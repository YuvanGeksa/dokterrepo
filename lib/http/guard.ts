import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ProviderError } from "@/lib/ai/providers/http";
import { sameOrigin } from "./same-origin";

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
type Ctx = { userId: string; db: ReturnType<typeof createSupabaseAdminClient> };

export function handle(bucket: string, max: number, run: (body: unknown, ctx: Ctx) => Promise<NextResponse>) {
  return async (req: NextRequest) => {
    try {
      if (!sameOrigin(req)) return fail("Request origin not allowed", 403);
      const { data: { user } } = await (await createSupabaseServerClient()).auth.getUser();
      if (!user) return fail("Sign in first", 401);
      const db = createSupabaseAdminClient();
      const { data: allowed, error } = await db.rpc("hit_rate_limit", { p_user: user.id, p_bucket: bucket, p_max: max, p_window: 60 });
      if (error) throw error;
      if (!allowed) return fail("Too many attempts. Wait a minute.", 429);
      return await run(await req.json().catch(() => null), { userId: user.id, db });
    } catch (error) {
      if (error instanceof ProviderError) return fail(error.message, error.status);
      console.error("Request failed", (error as { message?: string }).message);
      return fail("Request failed. Check server settings and migrations.", 500);
    }
  };
}
