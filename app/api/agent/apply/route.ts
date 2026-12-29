import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createApprovalReceipt, hashApprovalReceipt, safeHashEqual, verifyApprovalReceipt } from "@/lib/agent/approval";
import { canonicalizeChanges, hashCanonicalChanges, isUnexpired, transitionProposalStatus, type ChangeRecord } from "@/lib/agent/proposals";
import { decryptApiKey } from "@/lib/crypto/key-vault";
import { ProviderError } from "@/lib/ai/providers/http";
import { gh } from "@/lib/github/client";
import { hasInstalledRepositoryAccess } from "@/lib/github/access";
import { validBranchName, validRepositorySlug } from "@/lib/github/validation";
import { fail, handle } from "@/lib/http/guard";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

const title = z.string().trim().min(3).max(120).refine((value) => !/[\u0000-\u001f\u007f]/.test(value));
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), proposalId: z.string().uuid() }).strict(),
  z.object({ action: z.literal("commit"), proposalId: z.string().uuid(), receipt: z.string().min(10).max(4096), title }).strict(),
  z.object({ action: z.literal("pr"), proposalId: z.string().uuid(), title, base: z.string().refine(validBranchName) }).strict(),
]);

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;
type GitTreeEntry = { path: string; mode: string; type: string; sha: string };

type ProposalRow = {
  id: string; user_id: string; repo: string; source_branch: string; base_sha: string;
  changes: unknown; diff_hash: string; status: string; expires_at: string;
  approval_expires_at: string | null; approval_token_hash: string | null;
  working_branch: string | null; commit_sha: string | null;
};

async function getProposal(db: AdminClient, userId: string, id: string): Promise<ProposalRow | null> {
  const { data, error } = await db.from("change_proposals").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data as ProposalRow | null;
}

function storedChanges(row: ProposalRow): ChangeRecord[] {
  const changes = canonicalizeChanges(row.changes);
  const digest = hashCanonicalChanges(changes);
  if (!safeHashEqual(digest, row.diff_hash)) throw new Error("Stored proposal integrity check failed");
  return changes;
}

async function getToken(db: AdminClient, userId: string): Promise<string | null> {
  const { data, error } = await db.from("github_connections").select("ciphertext,iv,auth_tag").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data ? decryptApiKey({ ciphertext: data.ciphertext, iv: data.iv, authTag: data.auth_tag }) : null;
}

async function branchHead(token: string, repo: string, branch: string): Promise<string | null> {
  const data = await gh(token, `/repos/${repo}/branches/${encodeURIComponent(branch)}`).catch((error) => {
    if (error instanceof ProviderError && error.status === 404) return null;
    throw error;
  });
  return typeof data?.commit?.sha === "string" ? data.commit.sha : null;
}

async function verifyBaseFiles(token: string, repo: string, baseSha: string, changes: ChangeRecord[]) {
  const parent = await gh(token, `/repos/${repo}/git/commits/${baseSha}`);
  const tree: { truncated?: boolean; tree?: GitTreeEntry[] } = await gh(token, `/repos/${repo}/git/trees/${parent.tree.sha}?recursive=1`);
  if (tree.truncated) throw new Error("The base tree is too large to verify safely. No changes were written.");
  const entries = new Map((tree.tree ?? []).map((entry): [string, GitTreeEntry] => [entry.path, entry]));
  for (const change of changes) {
    const entry = entries.get(change.path);
    if (change.before === null) {
      if (entry) throw new Error(`The reviewed new file already exists: ${change.path}`);
      continue;
    }
    if (!entry || entry.type !== "blob" || !["100644", "100755"].includes(entry.mode)) {
      throw new Error(`The reviewed file is missing or unsupported: ${change.path}`);
    }
    const blob = await gh(token, `/repos/${repo}/git/blobs/${entry.sha}`);
    if (typeof blob.size === "number" && blob.size > 100_000) throw new Error(`The reviewed file is too large: ${change.path}`);
    const bytes = Buffer.from(blob.content, "base64");
    if (bytes.byteLength > 100_000) throw new Error(`The reviewed file is too large: ${change.path}`);
    const actual = bytes.toString("utf8");
    if (actual.includes("\0") || actual !== change.before) throw new Error(`The reviewed file no longer matches the proposal: ${change.path}`);
  }
  return { parent, entries };
}

export const POST = handle("apply", 10, async (body, { userId, db }) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) return fail("Invalid request", 400);
  const q = parsed.data;
  const row = await getProposal(db, userId, q.proposalId);
  if (!row) return fail("Proposal not found", 404);
  if (!validBranchName(row.source_branch) || !validRepositorySlug(row.repo) || !/^[0-9a-f]{40}$/.test(row.base_sha)) return fail("Stored proposal metadata is invalid", 409);

  let changes: ChangeRecord[];
  try { changes = storedChanges(row); }
  catch { return fail("Proposal integrity check failed. Re-run the agent.", 409); }

  const token = await getToken(db, userId);
  if (!token) return fail("Connect GitHub first", 409);
  if (!(await hasInstalledRepositoryAccess(token, row.repo))) return fail("Repository is no longer included in an authorized GitHub App installation", 403);
  const api = `/repos/${row.repo}`;

  if (q.action === "approve") {
    if (row.status !== "pending") return fail("This proposal is no longer awaiting approval", 409);
    if (!isUnexpired(row.expires_at)) {
      await db.from("change_proposals").update({ status: "stale" }).eq("id", row.id).eq("user_id", userId).eq("status", "pending");
      return fail("Proposal expired. Run the agent again.", 410);
    }
    const head = await branchHead(token, row.repo, row.source_branch);
    if (head !== row.base_sha) {
      await db.from("change_proposals").update({ status: "stale" }).eq("id", row.id).eq("user_id", userId).eq("status", "pending");
      return fail("The source branch changed after review. Run the agent again.", 409);
    }
    const expires = Math.min(Date.now() + 5 * 60_000, Date.parse(row.expires_at));
    const receipt = createApprovalReceipt({
      proposalId: row.id, userId, repo: row.repo, branch: row.source_branch,
      baseSha: row.base_sha, diffHash: row.diff_hash, exp: expires,
    });
    const approved = await transitionProposalStatus(db, {
      id: row.id, userId, from: "pending", to: "approved",
      extra: { approved_at: new Date().toISOString(), approval_expires_at: new Date(expires).toISOString(), approval_token_hash: hashApprovalReceipt(receipt) },
      match: { diff_hash: row.diff_hash },
    });
    if (!approved) return fail("This proposal was approved or changed in another request", 409);
    return NextResponse.json({ receipt, expiresAt: new Date(expires).toISOString() }, { headers: { "cache-control": "no-store" } });
  }

  if (q.action === "commit") {
    if (row.status !== "approved" || !row.approval_token_hash || !row.approval_expires_at) return fail("A fresh approval is required", 409);
    const claims = verifyApprovalReceipt(q.receipt);
    if (!claims || claims.proposalId !== row.id || claims.userId !== userId || claims.repo !== row.repo
      || claims.branch !== row.source_branch || claims.baseSha !== row.base_sha || claims.diffHash !== row.diff_hash
      || !isUnexpired(row.approval_expires_at) || claims.exp > Date.parse(row.approval_expires_at)
      || !safeHashEqual(hashApprovalReceipt(q.receipt), row.approval_token_hash)) {
      return fail("Approval receipt is invalid, expired, or does not match this proposal", 403);
    }
    if (!isUnexpired(row.expires_at)) return fail("Proposal expired. Run the agent again.", 410);
    if (await branchHead(token, row.repo, row.source_branch) !== row.base_sha) {
      await db.from("change_proposals").update({ status: "stale" }).eq("id", row.id).eq("user_id", userId).eq("status", "approved");
      return fail("The source branch changed after approval. Run the agent again.", 409);
    }

    let base: Awaited<ReturnType<typeof verifyBaseFiles>>;
    try { base = await verifyBaseFiles(token, row.repo, row.base_sha, changes); }
    catch (error) { return fail(error instanceof Error ? error.message : "Could not verify the reviewed files", 409); }
    if (await branchHead(token, row.repo, row.source_branch) !== row.base_sha) {
      await db.from("change_proposals").update({ status: "stale" }).eq("id", row.id).eq("user_id", userId).eq("status", "approved");
      return fail("The source branch changed during proposal verification. Run the agent again.", 409);
    }

    // Atomic compare-and-set consumes the approved proposal before any GitHub write.
    // Concurrent or replayed requests cannot both pass this transition.
    const claimed = await transitionProposalStatus(db, {
      id: row.id, userId, from: "approved", to: "consumed", extra: { consumed_at: new Date().toISOString() },
      match: { diff_hash: row.diff_hash, approval_token_hash: row.approval_token_hash },
    });
    if (!claimed) return fail("This approval has already been used", 409);

    const tree = await gh(token, `${api}/git/trees`, { method: "POST", body: JSON.stringify({
      base_tree: base.parent.tree.sha,
      tree: changes.map((change) => ({
        path: change.path,
        mode: base.entries.get(change.path)?.mode ?? "100644",
        type: "blob",
        ...(change.after === null ? { sha: null } : { content: change.after }),
      })),
    }) });
    const commit = await gh(token, `${api}/git/commits`, { method: "POST", body: JSON.stringify({
      message: q.title, tree: tree.sha, parents: [row.base_sha],
    }) });

    // Recheck immediately before creating the isolated working ref. The base branch is never updated.
    if (await branchHead(token, row.repo, row.source_branch) !== row.base_sha) {
      await db.from("change_proposals").update({ status: "stale" }).eq("id", row.id).eq("user_id", userId).eq("status", "consumed");
      return fail("The source branch moved during commit preparation. The proposal was consumed; run the agent again.", 409);
    }
    const workingBranch = `dokter-repo/${randomBytes(12).toString("hex")}`;
    await gh(token, `${api}/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${workingBranch}`, sha: commit.sha }) });
    if (await branchHead(token, row.repo, row.source_branch) !== row.base_sha) {
      await gh(token, `${api}/git/refs/heads/${encodeURIComponent(workingBranch)}`, { method: "DELETE" }).catch(() => null);
      await db.from("change_proposals").update({ status: "stale" }).eq("id", row.id).eq("user_id", userId).eq("status", "consumed");
      return fail("The source branch moved while the working branch was being created. The new branch was removed when possible; run the agent again.", 409);
    }
    const { error: savedError } = await db.from("change_proposals").update({
      status: "committed", working_branch: workingBranch, commit_sha: commit.sha,
    }).eq("id", row.id).eq("user_id", userId).eq("status", "consumed");
    if (savedError) {
      return NextResponse.json({ branch: workingBranch, commit: commit.sha, warning: "GitHub created the commit, but proposal status could not be saved. Do not replay the approval." }, { status: 202, headers: { "cache-control": "no-store" } });
    }
    return NextResponse.json({ branch: workingBranch, commit: commit.sha }, { headers: { "cache-control": "no-store" } });
  }

  if (row.status !== "committed" || !row.working_branch || !row.commit_sha) return fail("Commit this approved proposal before opening a pull request", 409);
  if (!validBranchName(row.working_branch) || !row.working_branch.startsWith("dokter-repo/") || !/^[0-9a-f]{40}$/.test(row.commit_sha)) return fail("Stored working-branch metadata is invalid", 409);
  if (!validBranchName(q.base) || q.base.startsWith("dokter-repo/") || q.base === row.working_branch) return fail("Invalid target branch", 400);
  const sourceHead = await branchHead(token, row.repo, row.working_branch);
  const targetHead = await branchHead(token, row.repo, q.base);
  if (sourceHead !== row.commit_sha || !targetHead) return fail("Source or target branch changed or is unavailable", 409);
  const prClaim = await transitionProposalStatus(db, { id: row.id, userId, from: "committed", to: "pr_pending" });
  if (!prClaim) return fail("A pull request is already being opened or was already created for this proposal", 409);
  const pr = await gh(token, `${api}/pulls`, { method: "POST", body: JSON.stringify({
    title: q.title, head: row.working_branch, base: q.base,
    body: `Proposed by Dokter Repo and explicitly approved. Proposal: ${row.id}`,
  }) });
  const { error: prSaveError } = await db.from("change_proposals").update({ status: "pr_opened", pull_request_url: pr.html_url })
    .eq("id", row.id).eq("user_id", userId).eq("status", "pr_pending");
  if (prSaveError) return NextResponse.json({ url: pr.html_url, warning: "Pull request opened, but proposal status could not be saved. Do not retry this proposal." }, { status: 202 });
  return NextResponse.json({ url: pr.html_url });
});
