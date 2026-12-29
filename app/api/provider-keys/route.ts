import { NextResponse } from "next/server";
import { z } from "zod";
import { encryptApiKey } from "@/lib/crypto/key-vault";
import { validateKey } from "@/lib/ai/providers/validate";
import { fail, handle } from "@/lib/http/guard";

const provider = z.enum(["gemini", "openai", "anthropic", "deepseek"]);
const saveBody = z.object({ provider, apiKey: z.string().trim().min(12).max(500).regex(/^[\x21-\x7e]+$/) });
export const POST = handle("keys", 10, async (body, { userId, db }) => {
  const p = saveBody.safeParse(body);
  if (!p.success) return fail("Invalid provider or API key", 400);
  const { provider, apiKey } = p.data;
  const check = await validateKey(provider, apiKey);
  if (check === "invalid") return fail("The provider rejected this key, or it cannot list models", 422);
  if (check === "unavailable") return fail("Could not verify with the provider. Try again.", 502);
  const { ciphertext, iv, authTag, keyVersion } = encryptApiKey(apiKey);
  const now = new Date().toISOString();
  const { error } = await db.from("provider_credentials").upsert({ user_id: userId, provider, ciphertext, iv, auth_tag: authTag, key_version: keyVersion, key_hint: apiKey.slice(-4), validated_at: now, updated_at: now }, { onConflict: "user_id,provider" });
  if (error) throw error;
  return NextResponse.json({ ok: true });
});

export const DELETE = handle("keys", 10, async (body, { userId, db }) => {
  const p = z.object({ provider }).safeParse(body);
  if (!p.success) return fail("Invalid provider", 400);
  const { error } = await db.from("provider_credentials").delete().eq("user_id", userId).eq("provider", p.data.provider);
  if (error) throw error;
  return NextResponse.json({ ok: true });
});
