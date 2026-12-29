import { test } from "node:test";
import assert from "node:assert/strict";
import { runAgent } from "../lib/agent/run";
import type { AIProviderAdapter } from "../lib/ai/providers/types";

test("agent runs tools, blocks secret files and redacts values", async () => {
  globalThis.fetch = async (url) => Response.json(String(url).includes("/trees/")
    ? { tree: [{ path: ".env", type: "blob", sha: "e" }, { path: "a.ts", type: "blob", sha: "a" }] }
    : { content: Buffer.from('const apiKey = "abcdefgh12345678";').toString("base64") });
  let turn = 0;
  let results: string[] = [];
  const adapter: AIProviderAdapter = {
    listModels: async () => [],
    generate: async (req) => {
      if (turn++ === 0) return { content: "", replay: {}, toolCalls: [".env", "a.ts"].map((path) => ({ id: path, name: "read_file", arguments: { path } })) };
      results = req.messages.filter((m) => m.role === "tool").map((m) => m.content);
      return { content: "done", replay: {}, toolCalls: [] };
    },
  };
  const answer = await runAgent({ adapter, model: "m", key: "k", ctx: { token: "t", repo: "o/r", branch: "main", sha: "s" }, instruction: "x", onStep: () => {} });
  assert.equal(answer, "done");
  assert.match(results[0], /^Blocked/);
  assert.match(results[1], /REDACTED/);
  assert.doesNotMatch(results.join(), /abcdefgh12345678/);
});


test("agent enforces an eight-tool-call budget across the whole run", async () => {
  let turn = 0;
  let reportedSteps = 0;
  let toolResults: string[] = [];
  const adapter: AIProviderAdapter = {
    listModels: async () => [],
    generate: async (req) => {
      if (turn++ === 0) return { content: "", replay: {}, toolCalls: Array.from({ length: 12 }, (_, i) => ({ id: `call-${i}`, name: "get_branch", arguments: {} })) };
      toolResults = req.messages.filter((message) => message.role === "tool").map((message) => message.content);
      return { content: "finished", replay: {}, toolCalls: [] };
    },
  };
  const answer = await runAgent({ adapter, model: "m", key: "k", ctx: { token: "t", repo: "o/r", branch: "main", sha: "s" }, instruction: "inspect", onStep: () => { reportedSteps++; } });
  assert.equal(answer, "finished");
  assert.equal(reportedSteps, 8);
  assert.equal(toolResults.length, 12);
  assert.equal(toolResults.filter((result) => result.includes("tool-call budget")).length, 4);
});
