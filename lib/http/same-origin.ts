import type { NextRequest } from "next/server";

export function sameOrigin(req: NextRequest) {
  const header = req.headers.get("origin");
  if (!header) return false;
  try {
    const origin = new URL(header);
    const host = req.headers.get("x-forwarded-host")?.split(",", 1)[0]?.trim() ?? req.headers.get("host");
    const protocol = req.headers.get("x-forwarded-proto")?.split(",", 1)[0]?.trim() ?? req.nextUrl.protocol.replace(":", "");
    return !!host && origin.host.toLowerCase() === host.toLowerCase() && origin.protocol === `${protocol}:`;
  } catch {
    return false;
  }
}
