import { test } from "node:test";
import assert from "node:assert/strict";
import { runChange, writable } from "../lib/agent/changes";
import type { RepoContext } from "../lib/agent/tools";

test("changes are staged only for safe paths and unique matches", async () => {
  globalThis.fetch = async () => Response.json({ content: Buffer.from("a = 1\nb = 1\n").toString("base64") });
  const ctx: RepoContext = { token: "t", repo: "o/r", branch: "main", sha: "s", tree: [{ path: "x.ts", type: "blob", sha: "1" }] };
  for (const path of [".env", "../x", ".github/workflows/ci.yml", "/tmp/x", "a\\b", ".git/config"]) assert.equal(writable(path), false);
  assert.match(await runChange(ctx, "edit_file", { path: "x.ts", old_text: "= 1", new_text: "= 2" }), /exactly once/);
  await runChange(ctx, "edit_file", { path: "x.ts", old_text: "a = 1", new_text: "a = 2" });
  assert.equal(ctx.changes?.get("x.ts")?.after, "a = 2\nb = 1\n");
});


test("changes reject secret-bearing files and symlink targets", async () => {
  globalThis.fetch = async (url) => String(url).includes("/trees/")
    ? Response.json({ tree: [{ path: "linked", type: "blob", mode: "120000", sha: "link" }, { path: "config.ts", type: "blob", mode: "100644", sha: "cfg" }] })
    : Response.json({ content: Buffer.from('const apiKey = "abcdefgh12345678";').toString("base64") });
  const ctx: RepoContext = { token: "t", repo: "o/r", branch: "main", sha: "s" };
  assert.match(await runChange(ctx, "delete_file", { path: "linked" }), /symbolic links/);
  assert.match(await runChange(ctx, "edit_file", { path: "config.ts", old_text: "abcdefgh", new_text: "redacted" }), /secret-like values/);
});
