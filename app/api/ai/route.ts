import { NextResponse } from "next/server";
import { z } from "zod";
import { decryptApiKey } from "@/lib/crypto/key-vault";
import { adapters, isUsable, priority, toolCapable, type Usable } from "@/lib/ai/providers/registry";
import { listToolModels, routeAuto } from "@/lib/ai/router";
import type { AgentMessage, ToolSpec } from "@/lib/ai/providers/types";
import { fail, handle } from "@/lib/http/guard";

export const maxDuration = 60;
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("models") }),
  z.object({ action: z.literal("generate"), model: z.string().max(200), prompt: z.string().trim().min(1).max(8000), probe: z.boolean() }),
]);
const clock: ToolSpec = { name: "get_current_time", description: "Returns the current UTC time", parameters: { type: "object", properties: { reason: { type: "string" } } } };

export const POST = handle("ai", 20, async (body, { userId, db }) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) return fail("Invalid request", 400);
  const { data: rows, error } = await db.from("provider_credentials").select("provider,ciphertext,iv,auth_tag").eq("user_id", userId);
  if (error) throw error;
  const keys: Partial<Record<Usable, string>> = {};
  for (const r of rows ?? []) if (isUsable(r.provider)) keys[r.provider] = decryptApiKey({ ciphertext: r.ciphertext, iv: r.iv, authTag: r.auth_tag });

  if (parsed.data.action === "models") {
    const saved = priority.filter((p) => keys[p]);
    const lists = await Promise.allSettled(saved.map(async (p) => (await listToolModels(p, keys[p]!)).map((m) => `${p}:${m}`)));
    return NextResponse.json({
      models: lists.flatMap((l) => (l.status === "fulfilled" ? l.value : [])),
      errors: saved.filter((_, i) => lists[i].status === "rejected").map((p) => `Could not list ${p} models.`),
    });
  }

  const { model, prompt, probe } = parsed.data;
  const run = async (provider: Usable, id: string, key: string) => {
    const messages: AgentMessage[] = [{ role: "user", content: probe ? `${prompt}\n\nCall get_current_time before answering.` : prompt }];
    const tools = probe ? [clock] : undefined;
    let res = await adapters[provider].generate({ model: id, messages, tools }, key);
    const toolsUsed = res.toolCalls.map((c) => c.name);
    if (toolsUsed.length) {
      messages.push({ role: "assistant", content: res.content, replay: res.replay },
        ...res.toolCalls.map((c) => ({ role: "tool" as const, content: new Date().toISOString(), toolCallId: c.id, toolName: c.name })));
      res = await adapters[provider].generate({ model: id, messages, tools }, key);
    }
    return NextResponse.json({ provider, model: id, content: res.content, toolsUsed });
  };
  if (model === "auto") return routeAuto(keys, run);
  const [provider, ...rest] = model.split(":");
  const id = rest.join(":");
  if (!isUsable(provider) || !toolCapable[provider].test(id)) return fail("This model is not in the tool-capable registry", 400);
  const key = keys[provider];
  return key ? run(provider, id, key) : fail("No key saved for this provider", 400);
});
