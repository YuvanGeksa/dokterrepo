import "server-only";
import type { ProviderId } from "./types";

const endpoints: Record<ProviderId, (k: string) => [string, Record<string, string>]> = {
  gemini: (k) => ["https://generativelanguage.googleapis.com/v1beta/models", { "x-goog-api-key": k }],
  openai: (k) => ["https://api.openai.com/v1/models", { authorization: `Bearer ${k}` }],
  anthropic: (k) => ["https://api.anthropic.com/v1/models", { "x-api-key": k, "anthropic-version": "2023-06-01" }],
  deepseek: (k) => ["https://api.deepseek.com/models", { authorization: `Bearer ${k}` }],
};

export async function validateKey(provider: ProviderId, key: string) {
  const [url, headers] = endpoints[provider](key);
  try {
    const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (res.ok) return "ok";
    return [401, 403].includes(res.status) || (provider === "gemini" && res.status === 400) ? "invalid" : "unavailable";
  } catch { return "unavailable"; }
}
