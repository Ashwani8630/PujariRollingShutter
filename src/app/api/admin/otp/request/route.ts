import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_OTP_COOKIE,
  createOtpChallenge,
  deliverEmailOtp,
  findAdminUserByEmail,
  getOtpCookieOptions,
  isHttpsRequest,
  isPrivilegedRole,
  isTwoFactorAuthEnabled,
  isValidEmail,
  listAdminUsers,
} from "@/lib/admin-auth";

const MAX_REQUESTS = 10;
const WINDOW_MS = 10 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function getClientKey(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "local";
}

export async function POST(req: NextRequest) {
  const clientKey = getClientKey(req);
  const now = Date.now();
  const record = attempts.get(clientKey);
  if (record && record.resetAt > now && record.count >= MAX_REQUESTS) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many OTP requests. Please wait a few minutes and retry.",
      },
      { status: 429 }
    );
  }

  let body: { email?: unknown; identifier?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const rawEmail =
    (typeof body.email === "string" && body.email.trim()) ||
    (typeof body.identifier === "string" && body.identifier.trim()) ||
    "";

  if (!rawEmail) {
    return NextResponse.json(
      { ok: false, error: "Enter your authorized Admin/Owner email address." },
      { status: 400 }
    );
  }

  if (!isValidEmail(rawEmail.trim().toLowerCase())) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Only email sign-in is enabled. Please enter a valid email address.",
      },
      { status: 400 }
    );
  }

  if (listAdminUsers().length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "No Admin/Owner email is configured on the server (.env.local).",
      },
      { status: 503 }
    );
  }

  const user = findAdminUserByEmail(rawEmail);
  if (!user) {
    const existing = attempts.get(clientKey);
    attempts.set(clientKey, {
      count: existing && existing.resetAt > now ? existing.count + 1 : 1,
      resetAt: existing && existing.resetAt > now ? existing.resetAt : now + WINDOW_MS,
    });
    return NextResponse.json(
      {
        ok: false,
        error: "No Admin or Owner account matches this email address.",
      },
      { status: 401 }
    );
  }

  if (!isPrivilegedRole(user.role)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "This user account has standard User access and cannot open the Admin Panel.",
      },
      { status: 403 }
    );
  }

  const challenge = createOtpChallenge(user);

  try {
    const deliveryResult = await deliverEmailOtp({
      email: user.email,
      userName: user.name,
      otp: challenge.otp,
    });

    const response = NextResponse.json({
      ok: true,
      email: user.email,
      userName: user.name,
      role: user.role,
      requiresTotp:
        isTwoFactorAuthEnabled() &&
        Boolean(user.totpEnabled && user.totpSecretEncrypted),
      twoFactorPaused: !isTwoFactorAuthEnabled(),
      expiresInSeconds: challenge.expiresInSeconds,
      delivery: deliveryResult.delivery,
    });

    response.cookies.set(
      ADMIN_OTP_COOKIE,
      challenge.challengeCookieToken,
      getOtpCookieOptions(isHttpsRequest(req.headers, req.nextUrl.protocol))
    );
    return response;
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not send Email OTP verification code.",
      },
      { status: 502 }
    );
  }
}
