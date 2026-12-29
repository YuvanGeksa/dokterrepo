import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const { data: { user } } = await (await createSupabaseServerClient()).auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  const id = process.env.GITHUB_CLIENT_ID;
  if (!id) return NextResponse.redirect(new URL("/repositories?error=config", req.url));
  const state = randomBytes(24).toString("hex");
  const res = NextResponse.redirect(`https://github.com/login/oauth/authorize?${new URLSearchParams({ client_id: id, state })}`);
  res.cookies.set("gh_state", `${state}.${user.id}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/github", maxAge: 600 });
  return res;
}
