import "server-only";
export class ProviderError extends Error {
  constructor(message: string, readonly status: number, readonly retryable = false) { super(message); }
}
export async function providerFetch(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(40_000) })
    .catch(() => { throw new ProviderError("Provider timed out or is unreachable", 504, true); });
  if (res.ok) return res.json();
  if (res.status === 401 || res.status === 403) throw new ProviderError("Provider rejected the API key", 422);
  if (res.status === 429) throw new ProviderError("Provider rate limit or quota reached", 429, true);
  if (res.status >= 500) throw new ProviderError("Provider is unavailable", 502, true);
  // Do not echo provider response bodies: some upstream errors can include submitted credentials.
  throw new ProviderError(`Provider rejected the request (${res.status}). Check the model and provider settings.`, 400);
}
