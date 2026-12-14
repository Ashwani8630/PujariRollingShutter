import { NextRequest, NextResponse } from "next/server";
import { getFullAdminSession } from "@/lib/admin-auth";
import {
  readWorkshopServerState,
  writeWorkshopServerState,
  WorkshopServerState,
} from "@/lib/workshop-server";
import { validateWorkshopPhone } from "@/lib/workshop-store";

export async function GET() {
  const session = await getFullAdminSession();
  const state = readWorkshopServerState();

  return NextResponse.json({
    ok: true,
    products: state.products,
    categories: state.categories,
    workshopPhone: state.workshopPhone,
    workshopPhones: state.workshopPhones,
    workshopContacts: state.workshopContacts,
    workshopName: state.workshopName,
    workshopSubheading: state.workshopSubheading,
    workshopAddress: state.workshopAddress,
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

  if (Array.isArray(body.workshopContacts)) {
    if (body.workshopContacts.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "At least one valid workshop mobile number is required.",
        },
        { status: 400 }
      );
    }
    for (const item of body.workshopContacts) {
      const check =
        item && typeof item === "object" && typeof item.phone === "string"
          ? validateWorkshopPhone(item.phone)
          : { valid: false, error: "Invalid mobile number format." };
      if (!check.valid) {
        return NextResponse.json(
          {
            ok: false,
            error:
              check.error ||
              "Please enter a valid mobile number (at least 10 digits).",
          },
          { status: 400 }
        );
      }
    }
  } else if (Array.isArray(body.workshopPhones)) {
    if (body.workshopPhones.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "At least one valid workshop mobile number is required.",
        },
        { status: 400 }
      );
    }
    for (const item of body.workshopPhones) {
      const check =
        typeof item === "string"
          ? validateWorkshopPhone(item)
          : { valid: false, error: "Invalid mobile number format." };
      if (!check.valid) {
        return NextResponse.json(
          {
            ok: false,
            error:
              check.error ||
              "Please enter a valid mobile number (at least 10 digits).",
          },
          { status: 400 }
        );
      }
    }
  } else if (body.workshopPhone !== undefined) {
    const check =
      typeof body.workshopPhone === "string"
        ? validateWorkshopPhone(body.workshopPhone)
        : { valid: false, error: "Invalid mobile number format." };
    if (!check.valid) {
      return NextResponse.json(
        {
          ok: false,
          error:
            check.error ||
            "Please enter a valid mobile number (at least 10 digits).",
        },
        { status: 400 }
      );
    }
  }

  if (
    body.workshopName !== undefined &&
    (typeof body.workshopName !== "string" || !body.workshopName.trim())
  ) {
    return NextResponse.json(
      { ok: false, error: "Workshop name cannot be empty." },
      { status: 400 }
    );
  }
  if (
    body.workshopAddress !== undefined &&
    (typeof body.workshopAddress !== "string" || !body.workshopAddress.trim())
  ) {
    return NextResponse.json(
      { ok: false, error: "Shop address cannot be empty." },
      { status: 400 }
    );
  }

  const next = writeWorkshopServerState(body);
  return NextResponse.json({ ok: true, ...next });
}
