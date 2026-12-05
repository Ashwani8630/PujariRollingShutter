import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CategoryItem,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_QUOTES,
  DEFAULT_WORKSHOP_PHONE,
  Product,
  QuoteInquiry,
} from "./workshop-store";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "pujari-data")
  : path.join(process.cwd(), "data");
const STATE_FILE_PATH = path.join(DATA_DIR, "workshop-state.json");

export interface WorkshopServerState {
  products: Product[];
  categories: CategoryItem[];
  quotes: QuoteInquiry[];
  workshopPhone: string;
}

export function readWorkshopServerState(): WorkshopServerState {
  try {
    if (!fs.existsSync(STATE_FILE_PATH)) {
      return {
        products: DEFAULT_PRODUCTS,
        categories: DEFAULT_CATEGORIES,
        quotes: DEFAULT_QUOTES,
        workshopPhone: DEFAULT_WORKSHOP_PHONE,
      };
    }
    const raw = fs.readFileSync(STATE_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<WorkshopServerState>;
    return {
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : DEFAULT_PRODUCTS,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_CATEGORIES,
      quotes: Array.isArray(parsed.quotes) ? parsed.quotes : DEFAULT_QUOTES,
      workshopPhone:
        typeof parsed.workshopPhone === "string" && parsed.workshopPhone.trim()
          ? parsed.workshopPhone.trim()
          : DEFAULT_WORKSHOP_PHONE,
    };
  } catch {
    return {
      products: DEFAULT_PRODUCTS,
      categories: DEFAULT_CATEGORIES,
      quotes: DEFAULT_QUOTES,
      workshopPhone: DEFAULT_WORKSHOP_PHONE,
    };
  }
}

export function writeWorkshopServerState(
  patch: Partial<WorkshopServerState>
): WorkshopServerState {
  const current = readWorkshopServerState();
  const next: WorkshopServerState = {
    products: Array.isArray(patch.products) ? patch.products : current.products,
    categories: Array.isArray(patch.categories)
      ? patch.categories
      : current.categories,
    quotes: Array.isArray(patch.quotes) ? patch.quotes : current.quotes,
    workshopPhone:
      typeof patch.workshopPhone === "string" && patch.workshopPhone.trim()
        ? patch.workshopPhone.trim()
        : current.workshopPhone,
  };
  fs.mkdirSync(path.dirname(STATE_FILE_PATH), { recursive: true });
  fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}

