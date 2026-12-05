export type ProductCategory = string;

export type ProductStatus = "Published" | "Draft";

export type QuoteStatus = "New" | "Measured" | "Quoted" | "Contacted";

export interface CategoryItem {
  id: string;
  name: string;
  pluralLabel: string;
  skuPrefix: string;
  defaultMounting: string;
  defaultImage: string;
}

export interface Product {
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  dimensions: string;
  gauge: string;
  finish: string;
  mounting: string;
  leadTime: string;
  inquiries: number;
  status: ProductStatus;
  image: string;
  contain?: boolean;
  description: string;
}

export interface QuoteInquiry {
  id: string;
  customer: string;
  phone: string;
  product: string;
  sku?: string;
  opening: string;
  notes?: string;
  date: string;
  status: QuoteStatus;
}

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  {
    id: "wall-gate",
    name: "Wall Gate",
    pluralLabel: "Wall Gates",
    skuPrefix: "GW",
    defaultMounting: "Anchor-bolted wall frame",
    defaultImage: "/images/gate-fluted.jpg",
  },
  {
    id: "rolling-shutter",
    name: "Rolling Shutter",
    pluralLabel: "Rolling Shutters",
    skuPrefix: "RS",
    defaultMounting: "Side guide channels & spring shaft box",
    defaultImage: "/images/shutter-galvanized.jpg",
  },
  {
    id: "steel-window",
    name: "Steel Window",
    pluralLabel: "Steel Windows",
    skuPrefix: "SW",
    defaultMounting: "Anchor-bolted masonry sub-frame",
    defaultImage: "/images/window-casement.jpg",
  },
  {
    id: "light-vent",
    name: "Light Vent",
    pluralLabel: "Light Vents",
    skuPrefix: "LV",
    defaultMounting: "Flush masonry flange",
    defaultImage: "/images/vent-louvered.jpg",
  },
];

export const GAUGE_OPTIONS: string[] = [
  "12G Mild Steel",
  "12G Forged Steel",
  "14G Forged Steel",
  "14G Mild Steel",
  "14G Wrought Iron",
  "16G Cold-Rolled Steel",
  "16G Galvanized Steel",
  "18G Galvanized Laths",
];

export const DEFAULT_WORKSHOP_PHONE = "+91 98220 23489";

export const DEFAULT_PRODUCTS: Product[] = [
  {
    sku: "GW-104",
    name: "Lotus Medallion Double Gate",
    category: "Wall Gate",
    price: 1850,
    dimensions: "8ft × 7ft",
    gauge: "14G Forged Steel",
    finish: "Oxidized Bronze",
    mounting: "Heavy-duty wall anchor hinges",
    leadTime: "14 days",
    inquiries: 9,
    status: "Published",
    image: "/images/gate-lotus.jpg",
    contain: false,
    description:
      "Embossed radial lotus medallion double-leaf security gate with heavy-duty brass mortise handles and concealed wall anchor hinges.",
  },
  {
    sku: "RS-150",
    name: "Galvanized Shop Rolling Shutter",
    category: "Rolling Shutter",
    price: 1180,
    dimensions: "10ft × 9ft",
    gauge: "18G Galvanized Laths",
    finish: "Zinc Grey / Bronze",
    mounting: "Side guide channels & spring shaft box",
    leadTime: "10 days",
    inquiries: 11,
    status: "Published",
    image: "/images/shutter-galvanized.jpg",
    contain: false,
    description:
      "Interlocking steel lath rolling shutter with heavy spring-assisted shaft, side guide channels, and twin bottom locks.",
  },
  {
    sku: "GW-112",
    name: "Fluted Vertical Wall Gate",
    category: "Wall Gate",
    price: 1420,
    dimensions: "7ft × 7ft",
    gauge: "12G Mild Steel",
    finish: "Matte Bronze-Black",
    mounting: "Welded box-section anchor frame",
    leadTime: "12 days",
    inquiries: 7,
    status: "Published",
    image: "/images/gate-fluted.jpg",
    contain: false,
    description:
      "Architectural vertical-bar double gate with welded box-section perimeter frame, weather-sealed drop bolt, and smart lock prep.",
  },
  {
    sku: "SW-201",
    name: "Grid Casement Steel Window",
    category: "Steel Window",
    price: 680,
    dimensions: "4ft × 5ft",
    gauge: "16G Cold-Rolled Steel",
    finish: "Powder-Coated Bronze",
    mounting: "Anchor-bolted masonry sub-frame",
    leadTime: "10 days",
    inquiries: 4,
    status: "Published",
    image: "/images/window-casement.jpg",
    contain: false,
    description:
      "Slim-profile thermally broken steel casement window with multi-point cam handle and EPDM acoustic perimeter gasket.",
  },
  {
    sku: "SW-208",
    name: "Forged Security Grille Window",
    category: "Steel Window",
    price: 540,
    dimensions: "4ft × 4ft",
    gauge: "14G Wrought Iron",
    finish: "Satin Patina Bronze",
    mounting: "Direct-anchor masonry lugs",
    leadTime: "10 days",
    inquiries: 3,
    status: "Published",
    image: "/images/window-grille.jpg",
    contain: false,
    description:
      "Direct-anchor wall security window grille fabricated from solid 12mm square bar with zinc-rich anti-rust primer.",
  },
  {
    sku: "LV-302",
    name: "Louvered Storm Light Vent",
    category: "Light Vent",
    price: 215,
    dimensions: "24in × 18in",
    gauge: "16G Galvanized Steel",
    finish: "Dark Bronze Powder Coat",
    mounting: "Flush masonry flange",
    leadTime: "7 days",
    inquiries: 2,
    status: "Published",
    image: "/images/vent-louvered.jpg",
    contain: false,
    description:
      "Angled rain-deflecting steel wall light vent with removable stainless insect mesh and flush masonry flange.",
  },
  {
    sku: "LV-309",
    name: "Geometric Laser-Cut Light Vent",
    category: "Light Vent",
    price: 260,
    dimensions: "30in × 18in",
    gauge: "14G Mild Steel",
    finish: "Oxidized Copper-Bronze",
    mounting: "Flush masonry flange",
    leadTime: "9 days",
    inquiries: 2,
    status: "Published",
    image: "/images/vent-geometric.jpg",
    contain: false,
    description:
      "Precision laser-cut architectural wall vent panel that brings filtered daylight and cross-ventilation while maintaining security.",
  },
];

export const DEFAULT_QUOTES: QuoteInquiry[] = [
  {
    id: "Q-401",
    customer: "Rajesh Kulkarni",
    phone: "+91 98220 44112",
    product: "Lotus Medallion Double Gate (GW-104)",
    sku: "GW-104",
    opening: "8ft 4in × 7ft 2in",
    date: "Today, 10:15 AM",
    status: "New",
  },
  {
    id: "Q-400",
    customer: "Meera Deshmukh",
    phone: "+91 97654 11890",
    product: "Galvanized Shop Rolling Shutter (RS-150)",
    sku: "RS-150",
    opening: "12ft × 9ft 6in",
    date: "Yesterday",
    status: "Measured",
  },
  {
    id: "Q-399",
    customer: "Suresh Patil",
    phone: "+91 98901 77320",
    product: "Grid Casement Steel Window (SW-201)",
    sku: "SW-201",
    opening: "4ft × 5ft",
    date: "Dec 2",
    status: "Quoted",
  },
];

export const STORAGE_KEYS = {
  products: "pujari_products_v2",
  categories: "pujari_categories_v2",
  quotes: "pujari_quotes_v2",
  phone: "pujari_workshop_phone_v2",
} as const;

export const SYNC_CHANNEL_NAME = "pujari_workshop_sync_v2";

export function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function deriveSkuPrefix(name: string): string {
  const words = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`;
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2);
  }
  return "PR";
}

export function getCategoryDefaultImage(
  category: ProductCategory,
  categories: CategoryItem[] = DEFAULT_CATEGORIES
): string {
  const found = categories.find(
    (c) => c.name.toLowerCase() === category.toLowerCase()
  );
  if (found?.defaultImage) return found.defaultImage;

  const lower = category.toLowerCase();
  if (lower.includes("shutter")) return "/images/shutter-galvanized.jpg";
  if (lower.includes("window") || lower.includes("grille")) {
    return "/images/window-casement.jpg";
  }
  if (lower.includes("vent")) return "/images/vent-louvered.jpg";
  return "/images/gate-fluted.jpg";
}

export function getCategoryDefaultMounting(
  category: ProductCategory,
  categories: CategoryItem[] = DEFAULT_CATEGORIES
): string {
  const found = categories.find(
    (c) => c.name.toLowerCase() === category.toLowerCase()
  );
  if (found?.defaultMounting) return found.defaultMounting;

  const lower = category.toLowerCase();
  if (lower.includes("shutter")) {
    return "Side guide channels & spring shaft box";
  }
  if (lower.includes("window")) return "Anchor-bolted masonry sub-frame";
  if (lower.includes("vent")) return "Flush masonry flange";
  return "Anchor-bolted wall frame";
}

export function generateUniqueSku(
  category: ProductCategory,
  existingProducts: Product[],
  categories: CategoryItem[] = DEFAULT_CATEGORIES
): string {
  const found = categories.find(
    (c) => c.name.toLowerCase() === category.toLowerCase()
  );
  const prefix = (found?.skuPrefix || deriveSkuPrefix(category)).toUpperCase();

  const existingSet = new Set(existingProducts.map((p) => p.sku.toUpperCase()));
  let num = 320;
  while (existingSet.has(`${prefix}-${num}`)) {
    num += 1;
  }
  return `${prefix}-${num}`;
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return `tel:${cleaned || phone}`;
}

export function parseLeadDays(leadTime: string): number {
  const matches = leadTime.match(/\d+/g);
  if (!matches || matches.length === 0) return 10;
  const nums = matches.map(Number).filter((n) => !Number.isNaN(n));
  if (nums.length === 0) return 10;
  return nums.reduce((sum, n) => sum + n, 0) / nums.length;
}

export function readStoredCategories(): CategoryItem[] {
  if (typeof window === "undefined") return DEFAULT_CATEGORIES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.categories);
    if (!raw) return DEFAULT_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_CATEGORIES;
    }
    return parsed.map((c) => ({
      id: c.id || slugifyCategory(String(c.name || "category")),
      name: String(c.name || "Category"),
      pluralLabel: String(c.pluralLabel || `${c.name}s`),
      skuPrefix: String(c.skuPrefix || deriveSkuPrefix(String(c.name || "PR"))),
      defaultMounting: String(
        c.defaultMounting || getCategoryDefaultMounting(String(c.name || ""))
      ),
      defaultImage: String(
        c.defaultImage || getCategoryDefaultImage(String(c.name || ""))
      ),
    }));
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export function writeStoredCategories(categories: CategoryItem[]): {
  ok: boolean;
  error?: string;
} {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.categories,
      JSON.stringify(categories)
    );
    broadcastSync("categories");
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Could not save categories to browser storage.",
    };
  }
}

export function readStoredProducts(): Product[] {
  if (typeof window === "undefined") return DEFAULT_PRODUCTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.products);
    if (!raw) return DEFAULT_PRODUCTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PRODUCTS;
    return parsed.map((item) => ({
      ...item,
      mounting:
        item.mounting ||
        getCategoryDefaultMounting(String(item.category || "")),
      status: item.status === "Draft" ? "Draft" : "Published",
      inquiries: typeof item.inquiries === "number" ? item.inquiries : 0,
      leadTime: item.leadTime || "10–14 days",
      price: typeof item.price === "number" ? item.price : 0,
    }));
  } catch {
    return DEFAULT_PRODUCTS;
  }
}

export function writeStoredProducts(products: Product[]): {
  ok: boolean;
  error?: string;
} {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(products));
    broadcastSync("products");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.name === "QuotaExceededError"
          ? "Browser storage limit reached. Try using a smaller photo."
          : "Could not save catalog changes to browser storage.",
    };
  }
}

export function readStoredQuotes(): QuoteInquiry[] {
  if (typeof window === "undefined") return DEFAULT_QUOTES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.quotes);
    if (!raw) return DEFAULT_QUOTES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_QUOTES;
  } catch {
    return DEFAULT_QUOTES;
  }
}

export function writeStoredQuotes(quotes: QuoteInquiry[]): {
  ok: boolean;
  error?: string;
} {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(STORAGE_KEYS.quotes, JSON.stringify(quotes));
    broadcastSync("quotes");
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not save inquiry to browser storage." };
  }
}

export function readStoredPhone(): string {
  if (typeof window === "undefined") return DEFAULT_WORKSHOP_PHONE;
  try {
    return (
      window.localStorage.getItem(STORAGE_KEYS.phone) || DEFAULT_WORKSHOP_PHONE
    );
  } catch {
    return DEFAULT_WORKSHOP_PHONE;
  }
}

export function writeStoredPhone(phone: string): {
  ok: boolean;
  error?: string;
} {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(STORAGE_KEYS.phone, phone);
    broadcastSync("phone");
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not save workshop phone number." };
  }
}

export function broadcastSync(
  kind: "products" | "categories" | "quotes" | "phone"
) {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return;
  }
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.postMessage({ kind, ts: Date.now() });
    channel.close();
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
}

/**
 * Downscales and compresses an uploaded image file so it fits comfortably
 * inside browser localStorage without hitting the ~5 MB quota.
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
