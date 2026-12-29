import { NextResponse } from "next/server";
import { z } from "zod";
import { runAgent } from "@/lib/agent/run";
import type { RepoContext } from "@/lib/agent/tools";
import { canonicalizeChanges, hashCanonicalChanges } from "@/lib/agent/proposals";
import { ProviderError } from "@/lib/ai/providers/http";
import { adapters, isUsable, toolCapable, type Usable } from "@/lib/ai/providers/registry";
import { routeAuto } from "@/lib/ai/router";
import { decryptApiKey } from "@/lib/crypto/key-vault";
import { validBranchName, validRepositorySlug } from "@/lib/github/validation";
import { gh } from "@/lib/github/client";
import { hasInstalledRepositoryAccess } from "@/lib/github/access";
import { fail, handle } from "@/lib/http/guard";

export const maxDuration = 300;
const schema = z.object({
  model: z.string().min(1).max(200),
  repo: z.string().refine(validRepositorySlug),
  branch: z.string().refine(validBranchName),
  sha: z.string().regex(/^[0-9a-f]{40}$/),
  instruction: z.string().trim().min(1).max(8000),
}).strict();
const open = (r: { ciphertext: string; iv: string; auth_tag: string }) => decryptApiKey({ ciphertext: r.ciphertext, iv: r.iv, authTag: r.auth_tag });

export const POST = handle("agent", 10, async (body, { userId, db }) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) return fail("Invalid request", 400);
  const { model, repo, branch, sha, instruction } = parsed.data;
  const [saved, github] = await Promise.all([
    db.from("provider_credentials").select("provider,ciphertext,iv,auth_tag").eq("user_id", userId),
    db.from("github_connections").select("ciphertext,iv,auth_tag").eq("user_id", userId).maybeSingle(),
  ]);
  if (saved.error) throw saved.error;
  if (github.error) throw github.error;
  if (!github.data) return fail("Connect GitHub first", 409);
  const token = open(github.data);
  const keys: Partial<Record<Usable, string>> = {};
  for (const r of saved.data ?? []) if (isUsable(r.provider)) keys[r.provider] = open(r);

  const [provider, ...rest] = model.split(":");
  const id = rest.join(":");
  if (model !== "auto" && (!isUsable(provider) || !toolCapable[provider].test(id) || !keys[provider])) return fail("That model is not available for your saved keys", 400);

  // Repository visibility alone is not authorization; require App installation scope.
  if (!(await hasInstalledRepositoryAccess(token, repo))) return fail("Repository is not included in a GitHub App installation authorized for this account", 403);

  // Do not let a client pair an arbitrary SHA with a branch it can access.
  const branchInfo = await gh(token, `/repos/${repo}/branches/${encodeURIComponent(branch)}`);
  if (branchInfo.commit?.sha !== sha) return fail("The selected branch changed. Refresh it and run the agent again.", 409);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (type: "step" | "changes" | "answer" | "error", text: string) => {
        try { controller.enqueue(encoder.encode(JSON.stringify({ type, text }) + "\n")); } catch { /* client left */ }
      };
      const run = async (p: Usable, m: string, key: string) => {
        send("step", `Using ${p}: ${m}`);
        const ctx: RepoContext = { token, repo, branch, sha };
        const answer = await runAgent({ adapter: adapters[p], model: m, key, ctx, instruction, onStep: (t) => send("step", t) });
        if (ctx.changes?.size) {
          const changes = canonicalizeChanges([...ctx.changes].map(([path, change]) => ({ path, ...change })));
          const diffHash = hashCanonicalChanges(changes);
          const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
          const { data, error } = await db.from("change_proposals").insert({
            user_id: userId, repo, source_branch: branch, base_sha: sha, changes,
            diff_hash: diffHash, status: "pending", expires_at: expiresAt,
          }).select("id").single();
          if (error || !data?.id) throw new Error("Could not persist the proposed changes. No GitHub write was made.");
          send("changes", JSON.stringify({ proposalId: data.id, changes }));
        }
        send("answer", answer);
      };
      try {
        await (model === "auto" ? routeAuto(keys, run) : run(provider as Usable, id, keys[provider as Usable]!));
      } catch (error) {
        if (!(error instanceof ProviderError)) console.error("Agent failed", (error as Error).message);
        send("error", error instanceof ProviderError ? error.message : "The agent failed. Check the server logs.");
      }
      try { controller.close(); } catch { /* already closed */ }
    },
  });
  return new NextResponse(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store, no-transform", "x-content-type-options": "nosniff" } });
});
