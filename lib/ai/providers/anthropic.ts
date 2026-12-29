import "server-only";
import { providerFetch } from "./http";
import type { AgentMessage, AIProviderAdapter, ToolSpec } from "./types";

const base = "https://api.anthropic.com/v1";
const headers = (key: string) => ({ "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" });
type ContentBlock = { type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown>; [key: string]: unknown };

function toMessages(messages: AgentMessage[]) {
  const out: { role: "user" | "assistant"; content: string | ContentBlock[] }[] = [];
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i];
    if (message.role === "tool") {
      const results: ContentBlock[] = [];
      while (i < messages.length && messages[i].role === "tool") {
        const tool = messages[i];
        results.push({ type: "tool_result", tool_use_id: tool.toolCallId ?? "", content: tool.content });
        i++;
      }
      i--;
      out.push({ role: "user", content: results });
      continue;
    }
    if (message.role === "assistant") {
      const replay = message.replay as { content?: ContentBlock[] } | undefined;
      const content = Array.isArray(replay?.content) ? replay.content : [{ type: "text", text: message.content }];
      out.push({ role: "assistant", content });
      continue;
    }
    out.push({ role: "user", content: message.content });
  }
  return out;
}

export const anthropic: AIProviderAdapter = {
  async listModels(key) {
    const data = await providerFetch(`${base}/models?limit=1000`, { headers: headers(key) });
    return (data.data ?? []).map((model: { id: string }) => model.id).filter((id: unknown): id is string => typeof id === "string");
  },
  async generate({ model, system, messages, tools }, key) {
    const data = await providerFetch(`${base}/messages`, {
      method: "POST",
      headers: headers(key),
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        system,
        messages: toMessages(messages),
        tools: tools?.map((tool: ToolSpec) => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.parameters ?? { type: "object", properties: {} },
        })),
      }),
    });
    const blocks = (data.content ?? []) as ContentBlock[];
    return {
      content: blocks.filter((block) => block.type === "text" && typeof block.text === "string").map((block) => block.text).join("\n"),
      toolCalls: blocks.filter((block) => block.type === "tool_use" && typeof block.name === "string")
        .map((block, index) => ({ id: block.id ?? `anthropic-${index}`, name: block.name!, arguments: block.input ?? {} })),
      replay: { content: blocks },
    };
  },
};
