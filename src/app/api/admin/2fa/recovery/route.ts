import { NextRequest, NextResponse } from "next/server";
import { getFullAdminSession, regenerateBackupCodes } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  const session = await getFullAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized. 2FA-verified admin session required." },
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
  const res = regenerateBackupCodes(session.userId, totpCode);
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.error },
      { status: res.status }
    );
  }

  return NextResponse.json({ ok: true, recoveryCodes: res.recoveryCodes });
}

