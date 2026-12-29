import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type ApprovalClaims = {
  v: 1;
  proposalId: string;
  userId: string;
  repo: string;
  branch: string;
  baseSha: string;
  diffHash: string;
  exp: number;
  nonce: string;
};

function secret(): Buffer {
  const value = process.env.APPROVAL_RECEIPT_SECRET_BASE64;
  if (!value) throw new Error("APPROVAL_RECEIPT_SECRET_BASE64 is not configured");
  const key = Buffer.from(value, "base64");
  if (key.length !== 32) throw new Error("Approval receipt secret must decode to exactly 32 bytes");
  return key;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createApprovalReceipt(claims: Omit<ApprovalClaims, "v" | "nonce">): string {
  const body: ApprovalClaims = { ...claims, v: 1, nonce: randomBytes(16).toString("base64url") };
  const payload = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyApprovalReceipt(token: string): ApprovalClaims | null {
  if (token.length > 4096) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  let supplied: Buffer;
  let expected: Buffer;
  try {
    supplied = Buffer.from(signature, "base64url");
    expected = Buffer.from(sign(payload), "base64url");
  } catch { return null; }
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as ApprovalClaims;
    if (parsed.v !== 1 || typeof parsed.proposalId !== "string" || typeof parsed.userId !== "string"
      || typeof parsed.repo !== "string" || typeof parsed.branch !== "string" || typeof parsed.baseSha !== "string"
      || typeof parsed.diffHash !== "string" || !/^[0-9a-f]{64}$/.test(parsed.diffHash)
      || !Number.isSafeInteger(parsed.exp) || typeof parsed.nonce !== "string") return null;
    if (parsed.exp <= Date.now()) return null;
    return parsed;
  } catch { return null; }
}

export function hashApprovalReceipt(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function safeHashEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}
