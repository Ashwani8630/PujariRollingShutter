import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error:
        "OTP verification is required to sign in. Request an OTP via /api/admin/otp/request.",
    },
    { status: 403 }
  );
}
