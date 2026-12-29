import { test } from "node:test";
import assert from "node:assert/strict";
import { ProviderError, providerFetch } from "../lib/ai/providers/http";

test("provider API error bodies are not reflected to clients", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ error: { message: "Rejected key: sk-secret-value-should-not-leak" } }, { status: 400 });
  try {
    await assert.rejects(
      providerFetch("https://provider.example/v1/models", { headers: { authorization: "Bearer sk-secret-value-should-not-leak" } }),
      (error: unknown) => error instanceof ProviderError
        && !error.message.includes("sk-secret-value-should-not-leak")
        && error.message.includes("400"),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
