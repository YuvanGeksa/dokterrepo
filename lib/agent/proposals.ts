import { createHash } from "node:crypto";
import { z } from "zod";
import { writable } from "./changes";

export type ChangeRecord = { path: string; before: string | null; after: string | null };

const changeSchema = z.object({
  path: z.string().min(1).max(300),
  before: z.string().max(100_000).nullable(),
  after: z.string().max(100_000).nullable(),
}).strict();

/** Validate and sort a proposal into a stable representation used for hashing and persistence. */
export function canonicalizeChanges(input: unknown): ChangeRecord[] {
  const parsed = z.array(changeSchema).min(1).max(20).safeParse(input);
  if (!parsed.success) throw new Error("Invalid proposal changes");

  const paths = new Set<string>();
  let totalBytes = 0;
  const changes = parsed.data.map((change) => {
    if (!writable(change.path) || change.path.includes("\\") || /[\u0000-\u001f\u007f]/.test(change.path)) {
      throw new Error("Proposal contains a protected or invalid path");
    }
    if (paths.has(change.path)) throw new Error("Proposal contains duplicate paths");
    paths.add(change.path);
    if (change.before === change.after) throw new Error("Proposal contains an unchanged file");
    totalBytes += Buffer.byteLength(change.before ?? "", "utf8") + Buffer.byteLength(change.after ?? "", "utf8");
    return { path: change.path, before: change.before, after: change.after };
  });
  if (totalBytes > 500_000) throw new Error("Proposal is too large");
  return changes.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

export function hashCanonicalChanges(changes: unknown): string {
  const canonical = canonicalizeChanges(changes);
  return createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex");
}

export function isUnexpired(value: string | Date, now = Date.now()): boolean {
  const expires = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(expires) && expires > now;
}


type ProposalStatus = "pending" | "approved" | "consumed" | "committed" | "pr_pending" | "pr_opened" | "stale";

type StatusFilter = {
  eq(column: string, value: string): StatusFilter;
  select(columns: string): { maybeSingle(): PromiseLike<{ data: unknown; error: unknown }> };
};
/** Only the database surface the compare-and-set uses. The Supabase admin client satisfies it. */
export type ProposalStore = {
  from(table: "change_proposals"): { update(values: Record<string, unknown>): StatusFilter };
};

/** Atomic database compare-and-set used to prevent duplicate approvals and writes. */
export async function transitionProposalStatus(
  db: ProposalStore,
  input: { id: string; userId: string; from: ProposalStatus; to: ProposalStatus; extra?: Record<string, unknown>; match?: Record<string, string> },
): Promise<boolean> {
  let query = db.from("change_proposals")
    .update({ ...(input.extra ?? {}), status: input.to })
    .eq("id", input.id)
    .eq("user_id", input.userId)
    .eq("status", input.from);
  for (const [key, value] of Object.entries(input.match ?? {})) query = query.eq(key, value);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) throw error;
  return !!data;
}
