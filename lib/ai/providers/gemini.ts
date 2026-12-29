import "server-only";
import { providerFetch, ProviderError } from "./http";
import type { AgentMessage, AIProviderAdapter } from "./types";

const base = "https://generativelanguage.googleapis.com/v1beta";
const headers = (key: string) => ({ "x-goog-api-key": key, "content-type": "application/json" });
type Part = { text?: string; thought?: boolean; functionCall?: { id?: string; name: string; args?: Record<string, unknown> } };

function toContents(messages: AgentMessage[]) {
  const out: { role: string; parts: unknown[] }[] = [];
  for (const m of messages) {
    if (m.role === "assistant") { out.push((m.replay as (typeof out)[number]) ?? { role: "model", parts: [{ text: m.content }] }); continue; }
    const id = m.toolCallId?.startsWith("local-") ? undefined : m.toolCallId;
    const part = m.role === "tool" ? { functionResponse: { id, name: m.toolName, response: { result: m.content } } } : { text: m.content };
    const last = out.at(-1);
    if (last?.role === "user") last.parts.push(part); else out.push({ role: "user", parts: [part] });
  }
  return out;
}

export const gemini: AIProviderAdapter = {
  async listModels(key) {
    const data = await providerFetch(`${base}/models?pageSize=1000`, { headers: headers(key) });
    return (data.models ?? []).filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m: { name: string }) => m.name.replace("models/", ""));
  },
  async generate({ model, system, messages, tools }, key) {
    const data = await providerFetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", headers: headers(key), body: JSON.stringify({
      contents: toContents(messages), systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      tools: tools ? [{ functionDeclarations: tools }] : undefined, generationConfig: { maxOutputTokens: 8192 } }) });
    const turn = data.candidates?.[0]?.content;
    const parts: Part[] = turn?.parts ?? [];
    if (!parts.length) throw new ProviderError(`Model returned no output (${data.candidates?.[0]?.finishReason ?? "blocked"})`, 502);
    return {
      content: parts.filter((p) => p.text && !p.thought).map((p) => p.text).join(""),
      toolCalls: parts.flatMap((p, i) => p.functionCall ? [{ id: p.functionCall.id ?? `local-${i}`, name: p.functionCall.name, arguments: p.functionCall.args ?? {} }] : []),
      replay: turn,
    };
  },
};
