import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CategoryItem,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_QUOTES,
  DEFAULT_WORKSHOP_ADDRESS,
  DEFAULT_WORKSHOP_NAME,
  DEFAULT_WORKSHOP_PHONE,
  DEFAULT_WORKSHOP_SUBHEADING,
  isValidWorkshopPhone,
  normalizePhoneKey,
  normalizeWorkshopBrand,
  normalizeWorkshopContacts,
  Product,
  QuoteInquiry,
  WorkshopContact,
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
  workshopPhones: string[];
  workshopContacts: WorkshopContact[];
  workshopName: string;
  workshopSubheading: string;
  workshopAddress: string;
}

export function readWorkshopServerState(): WorkshopServerState {
  try {
    if (!fs.existsSync(STATE_FILE_PATH)) {
      return {
        products: DEFAULT_PRODUCTS,
        categories: DEFAULT_CATEGORIES,
        quotes: DEFAULT_QUOTES,
        workshopPhone: DEFAULT_WORKSHOP_PHONE,
        workshopPhones: [DEFAULT_WORKSHOP_PHONE],
        workshopContacts: [{ phone: DEFAULT_WORKSHOP_PHONE }],
        workshopName: DEFAULT_WORKSHOP_NAME,
        workshopSubheading: DEFAULT_WORKSHOP_SUBHEADING,
        workshopAddress: DEFAULT_WORKSHOP_ADDRESS,
      };
    }
    const raw = fs.readFileSync(STATE_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<WorkshopServerState>;
    const workshopContacts = normalizeWorkshopContacts(
      parsed.workshopContacts,
      parsed.workshopPhones,
      parsed.workshopPhone
    );
    const workshopPhones = workshopContacts.map((c) => c.phone);
    const brand = normalizeWorkshopBrand({
      name: parsed.workshopName,
      subheading: parsed.workshopSubheading,
      address: parsed.workshopAddress,
    });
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
      workshopPhone: workshopPhones[0],
      workshopPhones,
      workshopContacts,
      workshopName: brand.name,
      workshopSubheading: brand.subheading,
      workshopAddress: brand.address,
    };
  } catch {
    return {
      products: DEFAULT_PRODUCTS,
      categories: DEFAULT_CATEGORIES,
      quotes: DEFAULT_QUOTES,
      workshopPhone: DEFAULT_WORKSHOP_PHONE,
      workshopPhones: [DEFAULT_WORKSHOP_PHONE],
      workshopContacts: [{ phone: DEFAULT_WORKSHOP_PHONE }],
      workshopName: DEFAULT_WORKSHOP_NAME,
      workshopSubheading: DEFAULT_WORKSHOP_SUBHEADING,
      workshopAddress: DEFAULT_WORKSHOP_ADDRESS,
    };
  }
}

export function writeWorkshopServerState(
  patch: Partial<WorkshopServerState>
): WorkshopServerState {
  const current = readWorkshopServerState();
  let nextContacts = current.workshopContacts;
  if (Array.isArray(patch.workshopContacts)) {
    const valid = patch.workshopContacts.filter(
      (c): c is WorkshopContact =>
        Boolean(c) && typeof c.phone === "string" && isValidWorkshopPhone(c.phone)
    );
    if (valid.length > 0) {
      nextContacts = normalizeWorkshopContacts(valid);
    }
  } else if (Array.isArray(patch.workshopPhones)) {
    const byKey = new Map(
      current.workshopContacts.map((c) => [normalizePhoneKey(c.phone), c.name])
    );
    const valid = patch.workshopPhones.filter(
      (p): p is string => typeof p === "string" && isValidWorkshopPhone(p)
    );
    if (valid.length > 0) {
      nextContacts = normalizeWorkshopContacts(
        valid.map((phone) => ({
          phone: phone.trim(),
          ...(byKey.get(normalizePhoneKey(phone))
            ? { name: byKey.get(normalizePhoneKey(phone)) }
            : {}),
        }))
      );
    }
  } else if (
    typeof patch.workshopPhone === "string" &&
    isValidWorkshopPhone(patch.workshopPhone)
  ) {
    const primary = patch.workshopPhone.trim();
    const firstName = current.workshopContacts[0]?.name;
    nextContacts = normalizeWorkshopContacts([
      ...(firstName ? [{ name: firstName, phone: primary }] : [{ phone: primary }]),
      ...current.workshopContacts.slice(1),
    ]);
  }
  const nextPhones = nextContacts.map((c) => c.phone);

  const brand = normalizeWorkshopBrand({
    name:
      typeof patch.workshopName === "string" && patch.workshopName.trim()
        ? patch.workshopName
        : current.workshopName,
    subheading:
      typeof patch.workshopSubheading === "string"
        ? patch.workshopSubheading
        : current.workshopSubheading,
    address:
      typeof patch.workshopAddress === "string" && patch.workshopAddress.trim()
        ? patch.workshopAddress
        : current.workshopAddress,
  });

  const next: WorkshopServerState = {
    products: Array.isArray(patch.products) ? patch.products : current.products,
    categories: Array.isArray(patch.categories)
      ? patch.categories
      : current.categories,
    quotes: Array.isArray(patch.quotes) ? patch.quotes : current.quotes,
    workshopPhone: nextPhones[0],
    workshopPhones: nextPhones,
    workshopContacts: nextContacts,
    workshopName: brand.name,
    workshopSubheading: brand.subheading,
    workshopAddress: brand.address,
  };
  fs.mkdirSync(path.dirname(STATE_FILE_PATH), { recursive: true });
  fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}

