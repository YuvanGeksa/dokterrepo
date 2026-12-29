import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/http/same-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 });
  await (await createSupabaseServerClient()).auth.signOut();
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
