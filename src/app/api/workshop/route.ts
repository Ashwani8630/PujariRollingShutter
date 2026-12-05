import { NextRequest, NextResponse } from "next/server";
import { getFullAdminSession } from "@/lib/admin-auth";
import {
  readWorkshopServerState,
  writeWorkshopServerState,
  WorkshopServerState,
} from "@/lib/workshop-server";

export async function GET() {
  const session = await getFullAdminSession();
  const state = readWorkshopServerState();

  return NextResponse.json({
    ok: true,
    products: state.products,
    categories: state.categories,
    workshopPhone: state.workshopPhone,
    ...(session ? { quotes: state.quotes } : {}),
  });
}

export async function PUT(req: NextRequest) {
  const session = await getFullAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  let body: Partial<WorkshopServerState>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const next = writeWorkshopServerState(body);
  return NextResponse.json({ ok: true, ...next });
}
