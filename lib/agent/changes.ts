import "server-only";
import { z } from "zod";
import type { ToolSpec } from "@/lib/ai/providers/types";
import { gh } from "@/lib/github/client";
import { redact, secretFile, tree, type RepoContext } from "./tools";

export const writable = (path: string) => path.length <= 300 && path.length > 0
  && !path.startsWith("/") && !path.includes("\\") && !/[\u0000-\u001f\u007f]/.test(path)
  && !secretFile.test(path) && !/^\.github\/workflows\//i.test(path)
  && !path.split("/").some((s) => s === "" || s === "." || s === ".." || s.toLowerCase() === ".git");

const str = { type: "string" };
export const changeSpecs: ToolSpec[] = [
  { name: "edit_file", description: "Propose replacing one exact, unique text in a file", parameters: { type: "object", properties: { path: str, old_text: str, new_text: str }, required: ["path", "old_text", "new_text"] } },
  { name: "write_file", description: "Propose a new file, or full new content for a small file", parameters: { type: "object", properties: { path: str, content: str }, required: ["path", "content"] } },
  { name: "delete_file", description: "Propose deleting a file", parameters: { type: "object", properties: { path: str }, required: ["path"] } },
];
const schema = z.object({ path: z.string(), content: z.string().max(100_000).optional(), old_text: z.string().min(1).max(50_000).optional(), new_text: z.string().max(50_000).optional() }).strict();

/** Stages a change in memory. Nothing is written to GitHub here. */
export async function runChange(c: RepoContext, name: string, raw: unknown): Promise<string> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return "Error: invalid arguments";
  const { path, content, old_text, new_text } = parsed.data;
  if (!writable(path)) return "Error: the agent may not change this path";
  const changes = (c.changes ??= new Map());
  const staged = changes.get(path);
  if (!staged && changes.size >= 20) return "Error: too many files";
  const file = (await tree(c)).find((f) => f.path === path);
  if (file?.mode === "120000") return "Error: symbolic links cannot be changed";
  if ((file?.size ?? 0) > 100_000) return "Error: file too large to edit";
  const blob = !staged && file ? await gh(c.token, `/repos/${c.repo}/git/blobs/${file.sha}`) : null;
  if (typeof blob?.size === "number" && blob.size > 100_000) return "Error: file too large to edit";
  const before = staged ? staged.before : blob ? Buffer.from(blob.content, "base64").toString("utf8") : null;
  const current = staged ? staged.after : before;
  if (before && Buffer.byteLength(before, "utf8") > 100_000) return "Error: file too large to edit";
  if (before?.includes("\0")) return "Error: binary file";
  if (before && redact(before) !== before) return "Error: this file contains secret-like values and cannot be changed";
  if (new_text?.includes("[REDACTED]") || content?.includes("[REDACTED]")) return "Error: do not write redacted placeholders";
  let after: string | null = null;
  if (name === "delete_file") {
    if (current === null) return "Error: file not found";
  } else if (name === "edit_file") {
    if (current === null || old_text === undefined || new_text === undefined) return "Error: file not found or text missing";
    if (current.split(old_text).length !== 2) return "Error: old_text must match exactly once";
    after = current.replace(old_text, () => new_text);
  } else {
    if (content === undefined) return "Error: content missing";
    if (before && redact(before) !== before) return "Error: this file has hidden values, use edit_file";
    after = content;
  }
  if (after && Buffer.byteLength(after, "utf8") > 100_000) return "Error: proposed file exceeds the 100 KB limit";
  if (after && redact(after) !== after) return "Error: proposed content contains secret-like values";
  if (after === before) changes.delete(path);
  else changes.set(path, { before, after });
  return `Proposed change to ${path}. It is written only if the user approves.`;
}
