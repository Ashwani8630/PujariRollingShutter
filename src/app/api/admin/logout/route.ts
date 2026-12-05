import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, isHttpsRequest } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req.headers, req.nextUrl.protocol),
    path: "/",
    maxAge: 0,
  });
  return response;
}
