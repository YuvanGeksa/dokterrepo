import "server-only";
import { adapters, pickDefault, priority, toolCapable, type Usable } from "./providers/registry";
import { ProviderError } from "./providers/http";

export const listToolModels = async (p: Usable, key: string) => (await adapters[p].listModels(key)).filter((m) => toolCapable[p].test(m));

/** Automatic routing: Gemini first; falls back only on timeouts, rate limits and outages. */
export async function routeAuto<T>(keys: Partial<Record<Usable, string>>, run: (p: Usable, model: string, key: string) => Promise<T>): Promise<T> {
  let last = new ProviderError("Add a supported provider key in Settings first", 400);
  for (const p of priority) {
    const key = keys[p];
    if (!key) continue;
    try {
      const model = pickDefault(p, await listToolModels(p, key));
      if (model) return await run(p, model, key);
    } catch (error) {
      if (!(error instanceof ProviderError) || !error.retryable) throw error;
      last = error;
    }
  }
  throw last;
}
