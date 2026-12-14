import { NextRequest, NextResponse } from "next/server";
import {
  readWorkshopServerState,
  writeWorkshopServerState,
} from "@/lib/workshop-server";
import { QuoteInquiry, validateWorkshopPhone } from "@/lib/workshop-store";

export async function POST(req: NextRequest) {
  let body: Partial<QuoteInquiry>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid quote payload." },
      { status: 400 }
    );
  }

  if (
    typeof body.id !== "string" ||
    typeof body.customer !== "string" ||
    typeof body.phone !== "string" ||
    typeof body.product !== "string"
  ) {
    return NextResponse.json(
      { ok: false, error: "Missing required quote fields." },
      { status: 400 }
    );
  }

  const phoneCheck = validateWorkshopPhone(body.phone);
  if (!phoneCheck.valid) {
    return NextResponse.json(
      {
        ok: false,
        error:
          phoneCheck.error ||
          "Please enter a valid mobile number (at least 10 digits).",
      },
      { status: 400 }
    );
  }

  const state = readWorkshopServerState();
  const newQuote: QuoteInquiry = {
    id: body.id,
    customer: body.customer.trim(),
    phone: body.phone.trim(),
    product: body.product.trim(),
    sku: typeof body.sku === "string" ? body.sku : undefined,
    opening:
      typeof body.opening === "string" && body.opening.trim()
        ? body.opening.trim()
        : "Custom site sizing",
    notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
    date:
      typeof body.date === "string" && body.date.trim()
        ? body.date
        : new Date().toISOString().slice(0, 10),
    status: "New",
  };

  const nextProducts = newQuote.sku
    ? state.products.map((p) =>
        p.sku === newQuote.sku ? { ...p, inquiries: p.inquiries + 1 } : p
      )
    : state.products;

  const dedupedQuotes = state.quotes.filter((q) => q.id !== newQuote.id);

  writeWorkshopServerState({
    quotes: [newQuote, ...dedupedQuotes],
    products: nextProducts,
  });

  return NextResponse.json({ ok: true, quote: newQuote }, { status: 201 });
}

