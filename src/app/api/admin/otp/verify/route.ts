import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_OTP_COOKIE,
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getSessionCookieOptions,
  isHttpsRequest,
  verifyOtpAndTwoFactor,
} from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  let body: { otp?: unknown; totpCode?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const emailOtp = typeof body.otp === "string" ? body.otp : "";
  const twoFactorCode =
    typeof body.totpCode === "string" ? body.totpCode : undefined;
  const challengeCookie = req.cookies.get(ADMIN_OTP_COOKIE)?.value;

  const check = verifyOtpAndTwoFactor(challengeCookie, emailOtp, twoFactorCode);
  if (!check.ok) {
    return NextResponse.json(
      { ok: false, error: check.error },
      { status: check.status }
    );
  }

  const isHttps = isHttpsRequest(req.headers, req.nextUrl.protocol);
  const sessionToken = createAdminSessionToken(
    check.user,
    check.twoFactorVerified
  );

  const response = NextResponse.json({
    ok: true,
    twoFactorSetupRequired: !check.twoFactorVerified,
    user: {
      id: check.user.id,
      name: check.user.name,
      role: check.user.role,
      email: check.user.email,
    },
  });

  response.cookies.set(ADMIN_OTP_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    sessionToken,
    getSessionCookieOptions(isHttps, !check.twoFactorVerified)
  );
  return response;
}
