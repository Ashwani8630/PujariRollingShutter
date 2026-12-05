import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { beginTwoFactorSetup, getAdminSession } from "@/lib/admin-auth";

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized. Verify Email OTP first." },
      { status: 401 }
    );
  }

  const setup = beginTwoFactorSetup(session.userId);
  if (!setup.ok) {
    return NextResponse.json(
      { ok: false, error: setup.error },
      { status: setup.status }
    );
  }

  const qrDataUrl = await QRCode.toDataURL(setup.otpauthUrl, {
    width: 220,
    margin: 2,
    color: {
      dark: "#1A1C1A",
      light: "#FFFFFF",
    },
  });

  return NextResponse.json({
    ok: true,
    email: setup.email,
    secret: setup.secret,
    otpauthUrl: setup.otpauthUrl,
    qrDataUrl,
  });
}

