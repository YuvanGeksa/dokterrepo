import { NextRequest, NextResponse } from "next/server";
import { encryptApiKey } from "@/lib/crypto/key-vault";
import { gh } from "@/lib/github/client";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const back = (query = "") => {
    const res = NextResponse.redirect(new URL(`/repositories${query}`, req.url));
    res.cookies.set("gh_state", "", { path: "/api/github", maxAge: 0 });
    return res;
  };
  try {
    const { data: { user } } = await (await createSupabaseServerClient()).auth.getUser();
    if (!user) return NextResponse.redirect(new URL("/login", req.url));
    const code = req.nextUrl.searchParams.get("code"), state = req.nextUrl.searchParams.get("state");
    if (!code || !state || req.cookies.get("gh_state")?.value !== `${state}.${user.id}`) return back("?error=state");
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code }),
    });
    const { access_token } = await res.json();
    if (!access_token) return back("?error=token");
    const { login } = await gh(access_token, "/user");
    const { ciphertext, iv, authTag } = encryptApiKey(access_token);
    const { error } = await createSupabaseAdminClient().from("github_connections")
      .upsert({ user_id: user.id, login, ciphertext, iv, auth_tag: authTag, updated_at: new Date().toISOString() });
    if (error) throw error;
    return back();
  } catch {
    return back("?error=failed");
  }
}
