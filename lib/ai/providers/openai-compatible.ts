import "server-only";
import { providerFetch, ProviderError } from "./http";
import type { AIProviderAdapter } from "./types";

type Call = { id: string; function: { name: string; arguments: string } };
const parse = (s: string) => { try { return JSON.parse(s || "{}"); } catch { throw new ProviderError("Model sent invalid tool arguments", 502); } };

export function openAICompatible(base: string, limitField: "max_completion_tokens" | "max_tokens"): AIProviderAdapter {
  const headers = (key: string) => ({ authorization: `Bearer ${key}`, "content-type": "application/json" });
  return {
    async listModels(key) {
      return ((await providerFetch(`${base}/models`, { headers: headers(key) })).data ?? []).map((m: { id: string }) => m.id);
    },
    async generate({ model, system, messages, tools }, key) {
      const data = await providerFetch(`${base}/chat/completions`, { method: "POST", headers: headers(key), body: JSON.stringify({
        model, [limitField]: 8192, tools: tools?.map((f) => ({ type: "function", function: f })),
        messages: [...(system ? [{ role: "system", content: system }] : []), ...messages.map((m) =>
          m.role === "assistant" ? m.replay ?? { role: "assistant", content: m.content }
          : m.role === "tool" ? { role: "tool", tool_call_id: m.toolCallId, content: m.content }
          : { role: "user", content: m.content })] }) });
      const msg = data.choices?.[0]?.message;
      if (!msg) throw new ProviderError("Model returned no output", 502);
      return { content: msg.content ?? "", replay: msg,
        toolCalls: (msg.tool_calls ?? []).map((c: Call) => ({ id: c.id, name: c.function.name, arguments: parse(c.function.arguments) })) };
    },
  };
}
