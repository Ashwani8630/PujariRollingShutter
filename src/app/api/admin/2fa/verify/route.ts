import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  confirmTwoFactorSetup,
  createAdminSessionToken,
  getAdminSession,
  getSessionCookieOptions,
  isHttpsRequest,
} from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized. Sign in with Email OTP first." },
      { status: 401 }
    );
  }

  let body: { totpCode?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const totpCode = typeof body.totpCode === "string" ? body.totpCode : "";
  const result = confirmTwoFactorSetup(session.userId, totpCode);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status }
    );
  }

  const isHttps = isHttpsRequest(req.headers, req.nextUrl.protocol);
  const fullToken = createAdminSessionToken(result.user, true);

  const response = NextResponse.json({
    ok: true,
    recoveryCodes: result.recoveryCodes,
  });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    fullToken,
    getSessionCookieOptions(isHttps, false)
  );
  return response;
}

