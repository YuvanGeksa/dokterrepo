import { test } from "node:test";
import assert from "node:assert/strict";
import { gemini } from "../lib/ai/providers/gemini";
import { openAICompatible } from "../lib/ai/providers/openai-compatible";
import type { AIProviderAdapter } from "../lib/ai/providers/types";

async function roundTrip(adapter: AIProviderAdapter, reply: unknown) {
  const sent: string[] = [];
  globalThis.fetch = async (_url, init) => { sent.push(String(init?.body)); return Response.json(reply); };
  const user = { role: "user" as const, content: "hi" };
  const first = await adapter.generate({ model: "m", messages: [user] }, "k");
  const call = first.toolCalls[0];
  await adapter.generate({ model: "m", messages: [user, { role: "assistant", content: "", replay: first.replay }, { role: "tool", content: "ok", toolCallId: call.id, toolName: call.name }] }, "k");
  assert.equal(call.name, "f");
  return sent[1];
}
test("gemini keeps the thought signature", async () => {
  const body = await roundTrip(gemini, { candidates: [{ content: { role: "model", parts: [{ functionCall: { name: "f", args: {} }, thoughtSignature: "sig" }] } }] });
  assert.match(body, /"thoughtSignature":"sig".*"functionResponse"/);
});
test("openai format returns the tool result", async () => {
  const body = await roundTrip(openAICompatible("https://x", "max_tokens"), { choices: [{ message: { role: "assistant", tool_calls: [{ id: "c1", function: { name: "f", arguments: "{}" } }] } }] });
  assert.match(body, /"tool_call_id":"c1"/);
});
