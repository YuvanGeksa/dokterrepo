import "server-only";
import { ProviderError } from "@/lib/ai/providers/http";

export async function gh(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { ...(init.headers as Record<string, string> | undefined), authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(init.body ? { "content-type": "application/json" } : {}) },
    cache: "no-store", signal: AbortSignal.timeout(20_000),
  }).catch(() => { throw new ProviderError("GitHub is unreachable", 504); });
  if (res.ok) {
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  if (res.status === 401) throw new ProviderError("GitHub session expired. Connect GitHub again.", 409);
  if (res.status === 429 || res.headers.has("retry-after") || res.headers.get("x-ratelimit-remaining") === "0") throw new ProviderError("GitHub rate limit reached. Try again later.", 429);
  if (res.status === 403) throw new ProviderError("GitHub refused. Check that the app has Contents and Pull requests write access.", 403);
  if (res.status === 422) throw new ProviderError(`GitHub rejected the request: ${(await res.json().catch(() => ({}))).message ?? "validation failed"}`, 422);
  if (res.status === 404 || res.status === 409) throw new ProviderError("Not found, empty, or not accessible to the app", 404);
  throw new ProviderError(`GitHub request failed (${res.status})`, 502);
}
