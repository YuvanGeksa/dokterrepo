import { test } from "node:test";
import assert from "node:assert/strict";
import { createApprovalReceipt, hashApprovalReceipt, safeHashEqual, verifyApprovalReceipt } from "../lib/agent/approval";
import { canonicalizeChanges, hashCanonicalChanges, isUnexpired, transitionProposalStatus } from "../lib/agent/proposals";

process.env.APPROVAL_RECEIPT_SECRET_BASE64 = Buffer.alloc(32, 7).toString("base64");

const claims = {
  proposalId: "4c7a5f03-9b6a-4fca-9e56-123456789abc",
  userId: "4c7a5f03-9b6a-4fca-9e56-123456789abc",
  repo: "owner/repo",
  branch: "main",
  baseSha: "a".repeat(40),
  diffHash: "b".repeat(64),
  exp: Date.now() + 60_000,
};

test("approval receipt is signed and bound to its exact claims", () => {
  const receipt = createApprovalReceipt(claims);
  const verified = verifyApprovalReceipt(receipt);
  assert.ok(verified);
  assert.equal(verified.proposalId, claims.proposalId);
  assert.equal(verified.userId, claims.userId);
  assert.equal(verified.repo, claims.repo);
  assert.equal(verified.branch, claims.branch);
  assert.equal(verified.baseSha, claims.baseSha);
  assert.equal(verified.diffHash, claims.diffHash);
  assert.equal(safeHashEqual(hashApprovalReceipt(receipt), hashApprovalReceipt(receipt)), true);
});

test("approval receipt tampering and expiration are rejected", () => {
  const receipt = createApprovalReceipt(claims);
  const [payload, signature] = receipt.split(".");
  assert.equal(verifyApprovalReceipt(`${payload}.${signature.slice(0, -2)}aa`), null);
  assert.equal(verifyApprovalReceipt(createApprovalReceipt({ ...claims, exp: Date.now() - 1 })), null);
});

test("canonical diff hashes are order-independent and tamper-evident", () => {
  const first = [
    { path: "b.ts", before: "b0", after: "b1" },
    { path: "a.ts", before: "a0", after: "a1" },
  ];
  const reversed = [...first].reverse();
  assert.deepEqual(canonicalizeChanges(first), canonicalizeChanges(reversed));
  assert.equal(hashCanonicalChanges(first), hashCanonicalChanges(reversed));
  assert.notEqual(hashCanonicalChanges(first), hashCanonicalChanges([{ ...first[0], after: "tampered" }, first[1]]));
});

test("canonical diff rejects duplicate, protected, oversized, and no-op files", () => {
  assert.throws(() => canonicalizeChanges([
    { path: "same.ts", before: "a", after: "b" },
    { path: "same.ts", before: "a", after: "c" },
  ]));
  assert.throws(() => canonicalizeChanges([{ path: ".env", before: null, after: "secret" }]));
  assert.throws(() => canonicalizeChanges([{ path: "same.ts", before: "a", after: "a" }]));
  assert.throws(() => canonicalizeChanges([{ path: "large.ts", before: null, after: "x".repeat(100_001) }]));
});

test("expiry helper rejects invalid and expired timestamps", () => {
  assert.equal(isUnexpired(new Date(Date.now() + 1000)), true);
  assert.equal(isUnexpired(new Date(Date.now() - 1000)), false);
  assert.equal(isUnexpired("not-a-date"), false);
});


test("proposal status compare-and-set allows only one approval/commit claimant", async () => {
  let status = "approved";
  let lastFilters: Record<string, string> = {};
  const db = {
    from: () => ({
      update: (patch: Record<string, unknown>) => {
        const filters: Record<string, string> = {};
        const query = {
          eq: (key: string, value: string) => { filters[key] = value; lastFilters = { ...filters }; return query; },
          select: () => query,
          maybeSingle: async () => {
            if (filters.id !== claims.proposalId || filters.user_id !== claims.userId || filters.status !== status) return { data: null, error: null };
            status = String(patch.status);
            return { data: { id: claims.proposalId }, error: null };
          },
        };
        return query;
      },
    }),
  };
  const [first, replay] = await Promise.all([
    transitionProposalStatus(db, { id: claims.proposalId, userId: claims.userId, from: "approved", to: "consumed", match: { diff_hash: claims.diffHash, approval_token_hash: "f".repeat(64) } }),
    transitionProposalStatus(db, { id: claims.proposalId, userId: claims.userId, from: "approved", to: "consumed", match: { diff_hash: claims.diffHash, approval_token_hash: "f".repeat(64) } }),
  ]);
  assert.equal([first, replay].filter(Boolean).length, 1);
  assert.equal(status, "consumed");
  assert.equal(lastFilters.diff_hash, claims.diffHash);
  assert.equal(lastFilters.approval_token_hash, "f".repeat(64));
});
