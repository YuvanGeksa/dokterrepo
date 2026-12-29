import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let signedIn = false;
  if (url && key) {
    const supabase = createServerClient(url, key, { cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list: { name: string; value: string; options: import("@supabase/ssr").CookieOptions }[]) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    } });
    signedIn = !!(await supabase.auth.getUser()).data.user;
  }
  const isLogin = req.nextUrl.pathname === "/login";
  if (signedIn !== isLogin) return res;
  const out = NextResponse.redirect(new URL(signedIn ? "/dashboard" : "/login", req.url));
  res.cookies.getAll().forEach((c) => out.cookies.set(c));
  return out;
}
export const config = { matcher: ["/login", "/dashboard/:path*", "/agent/:path*", "/repositories/:path*", "/activity/:path*", "/settings/:path*"] };
