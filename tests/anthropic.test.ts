import { test } from "node:test";
import assert from "node:assert/strict";
import { anthropic } from "../lib/ai/providers/anthropic";

type CapturedRequest = {
  messages: { role: string; content: string | { type: string; tool_use_id?: string }[] }[];
};

test("Anthropic adapter normalizes tool use and groups tool results into a user message", async () => {
  const requests: CapturedRequest[] = [];
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json({
      content: [{ type: "text", text: "Checking files" }, { type: "tool_use", id: "tool-1", name: "read_file", input: { path: "README.md" } }],
    });
  };
  const first = await anthropic.generate({
    model: "claude-model-id",
    system: "Be safe",
    messages: [{ role: "user", content: "Inspect README" }],
    tools: [{ name: "read_file", description: "Read file", parameters: { type: "object", properties: {} } }],
  }, "test-key");
  assert.equal(first.content, "Checking files");
  assert.deepEqual(first.toolCalls[0], { id: "tool-1", name: "read_file", arguments: { path: "README.md" } });

  await anthropic.generate({
    model: "claude-model-id",
    messages: [
      { role: "user", content: "Inspect README" },
      { role: "assistant", content: first.content, replay: first.replay },
      { role: "tool", content: "README lines", toolCallId: "tool-1", toolName: "read_file" },
    ],
  }, "test-key");
  assert.equal(requests[1].messages[1].role, "assistant");
  assert.equal(requests[1].messages[2].role, "user");
  const toolResults = requests[1].messages[2].content;
  assert.ok(Array.isArray(toolResults));
  assert.equal(toolResults[0].type, "tool_result");
  assert.equal(toolResults[0].tool_use_id, "tool-1");
});
