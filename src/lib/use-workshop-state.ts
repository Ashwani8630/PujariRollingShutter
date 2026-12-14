"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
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
  normalizeWorkshopBrand,
  normalizeWorkshopContacts,
  normalizeWorkshopPhones,
  Product,
  QuoteInquiry,
  readStoredBrand,
  readStoredCategories,
  readStoredContacts,
  readStoredPhones,
  readStoredProducts,
  readStoredQuotes,
  STORAGE_KEYS,
  SYNC_CHANNEL_NAME,
  WorkshopBrand,
  WorkshopContact,
  writeStoredBrand,
  writeStoredCategories,
  writeStoredContacts,
  writeStoredPhones,
  writeStoredProducts,
  writeStoredQuotes,
} from "./workshop-store";

export interface SaveResult {
  ok: boolean;
  error?: string;
}

const DEFAULT_WORKSHOP_CONTACTS: WorkshopContact[] = [
  { phone: DEFAULT_WORKSHOP_PHONE },
];
const DEFAULT_WORKSHOP_BRAND: WorkshopBrand = {
  name: DEFAULT_WORKSHOP_NAME,
  subheading: DEFAULT_WORKSHOP_SUBHEADING,
  address: DEFAULT_WORKSHOP_ADDRESS,
};
const listeners = new Set<() => void>();
let cachedProductsRaw: string | null = null;
let cachedProductsVal: Product[] = DEFAULT_PRODUCTS;
let cachedCategoriesRaw: string | null = null;
let cachedCategoriesVal: CategoryItem[] = DEFAULT_CATEGORIES;
let cachedQuotesRaw: string | null = null;
let cachedQuotesVal: QuoteInquiry[] = DEFAULT_QUOTES;
let cachedContactsRaw: string | null = null;
let cachedContactsVal: WorkshopContact[] = DEFAULT_WORKSHOP_CONTACTS;
let cachedBrandRaw: string | null = null;
let cachedBrandVal: WorkshopBrand = DEFAULT_WORKSHOP_BRAND;
let syncInFlight: Promise<void> | null = null;

function notifyAll() {
  for (const listener of listeners) {
    listener();
  }
}

async function syncFromServer(): Promise<void> {
  if (typeof window === "undefined") return;
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    try {
      const res = await fetch("/api/workshop", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        products?: Product[];
        categories?: CategoryItem[];
        quotes?: QuoteInquiry[];
        workshopPhone?: string;
        workshopPhones?: string[];
        workshopContacts?: WorkshopContact[];
        workshopName?: string;
        workshopSubheading?: string;
        workshopAddress?: string;
      };
      if (!data.ok) return;

      let changed = false;
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        const nextRaw = JSON.stringify(data.categories);
        if (window.localStorage.getItem(STORAGE_KEYS.categories) !== nextRaw) {
          writeStoredCategories(data.categories);
          cachedCategoriesRaw = null;
          changed = true;
        }
      }
      if (Array.isArray(data.products) && data.products.length > 0) {
        const nextRaw = JSON.stringify(data.products);
        if (window.localStorage.getItem(STORAGE_KEYS.products) !== nextRaw) {
          writeStoredProducts(data.products);
          cachedProductsRaw = null;
          changed = true;
        }
      }
      if (Array.isArray(data.quotes)) {
        const nextRaw = JSON.stringify(data.quotes);
        if (window.localStorage.getItem(STORAGE_KEYS.quotes) !== nextRaw) {
          writeStoredQuotes(data.quotes);
          cachedQuotesRaw = null;
          changed = true;
        }
      }
      const hasServerContacts =
        (Array.isArray(data.workshopContacts) &&
          data.workshopContacts.length > 0) ||
        (Array.isArray(data.workshopPhones) && data.workshopPhones.length > 0) ||
        (typeof data.workshopPhone === "string" && data.workshopPhone.trim());
      if (hasServerContacts) {
        const nextContacts = normalizeWorkshopContacts(
          data.workshopContacts,
          data.workshopPhones,
          data.workshopPhone
        );
        const nextRaw = JSON.stringify(nextContacts);
        if (window.localStorage.getItem(STORAGE_KEYS.contacts) !== nextRaw) {
          writeStoredContacts(nextContacts);
          cachedContactsRaw = null;
          changed = true;
        }
      }
      if (
        typeof data.workshopName === "string" ||
        typeof data.workshopSubheading === "string" ||
        typeof data.workshopAddress === "string"
      ) {
        const nextBrand = normalizeWorkshopBrand({
          name: data.workshopName,
          subheading: data.workshopSubheading,
          address: data.workshopAddress,
        });
        const nextRaw = JSON.stringify(nextBrand);
        if (window.localStorage.getItem(STORAGE_KEYS.brand) !== nextRaw) {
          writeStoredBrand(nextBrand);
          cachedBrandRaw = null;
          changed = true;
        }
      }

      if (changed) {
        notifyAll();
      }
    } catch {
      // Offline / network errors fall back gracefully to localStorage
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

function pushAdminStatePatch(patch: {
  products?: Product[];
  categories?: CategoryItem[];
  quotes?: QuoteInquiry[];
  workshopPhone?: string;
  workshopPhones?: string[];
  workshopContacts?: WorkshopContact[];
  workshopName?: string;
  workshopSubheading?: string;
  workshopAddress?: string;
}) {
  if (typeof window === "undefined") return;
  void fetch("/api/workshop", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  }).catch(() => {
    // Ignore transient network errors; localStorage remains intact
  });
}

function subscribeWorkshop(callback: () => void): () => void {
  listeners.add(callback);

  const onStorage = (e: StorageEvent) => {
    if (
      e.key === STORAGE_KEYS.products ||
      e.key === STORAGE_KEYS.categories ||
      e.key === STORAGE_KEYS.quotes ||
      e.key === STORAGE_KEYS.phone ||
      e.key === STORAGE_KEYS.phones ||
      e.key === STORAGE_KEYS.contacts ||
      e.key === STORAGE_KEYS.brand ||
      e.key === null
    ) {
      callback();
    }
  };

  window.addEventListener("storage", onStorage);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = () => callback();
    } catch {
      channel = null;
    }
  }

  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
    channel?.close();
  };
}

function getProductsSnapshot(): Product[] {
  if (typeof window === "undefined") return DEFAULT_PRODUCTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.products);
    if (raw === cachedProductsRaw) return cachedProductsVal;
    cachedProductsRaw = raw;
    cachedProductsVal = readStoredProducts();
    return cachedProductsVal;
  } catch {
    return DEFAULT_PRODUCTS;
  }
}

function getCategoriesSnapshot(): CategoryItem[] {
  if (typeof window === "undefined") return DEFAULT_CATEGORIES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.categories);
    if (raw === cachedCategoriesRaw) return cachedCategoriesVal;
    cachedCategoriesRaw = raw;
    cachedCategoriesVal = readStoredCategories();
    return cachedCategoriesVal;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

function getQuotesSnapshot(): QuoteInquiry[] {
  if (typeof window === "undefined") return DEFAULT_QUOTES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.quotes);
    if (raw === cachedQuotesRaw) return cachedQuotesVal;
    cachedQuotesRaw = raw;
    cachedQuotesVal = readStoredQuotes();
    return cachedQuotesVal;
  } catch {
    return DEFAULT_QUOTES;
  }
}

function getContactsSnapshot(): WorkshopContact[] {
  if (typeof window === "undefined") return DEFAULT_WORKSHOP_CONTACTS;
  try {
    const rawContacts = window.localStorage.getItem(STORAGE_KEYS.contacts);
    const rawList = window.localStorage.getItem(STORAGE_KEYS.phones);
    const single = window.localStorage.getItem(STORAGE_KEYS.phone);
    const cacheKey = `${rawContacts || ""}||${rawList || ""}||${single || ""}`;
    if (cacheKey === cachedContactsRaw) return cachedContactsVal;
    cachedContactsRaw = cacheKey;
    cachedContactsVal = readStoredContacts();
    return cachedContactsVal;
  } catch {
    return DEFAULT_WORKSHOP_CONTACTS;
  }
}

function getBrandSnapshot(): WorkshopBrand {
  if (typeof window === "undefined") return DEFAULT_WORKSHOP_BRAND;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.brand);
    if (raw === cachedBrandRaw) return cachedBrandVal;
    cachedBrandRaw = raw;
    cachedBrandVal = readStoredBrand();
    return cachedBrandVal;
  } catch {
    return DEFAULT_WORKSHOP_BRAND;
  }
}

const getServerProducts = () => DEFAULT_PRODUCTS;
const getServerCategories = () => DEFAULT_CATEGORIES;
const getServerQuotes = () => DEFAULT_QUOTES;
const getServerContacts = () => DEFAULT_WORKSHOP_CONTACTS;
const getServerBrand = () => DEFAULT_WORKSHOP_BRAND;

export function useWorkshopState() {
  useEffect(() => {
    void syncFromServer();
    const onFocus = () => {
      void syncFromServer();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const products = useSyncExternalStore(
    subscribeWorkshop,
    getProductsSnapshot,
    getServerProducts
  );
  const categories = useSyncExternalStore(
    subscribeWorkshop,
    getCategoriesSnapshot,
    getServerCategories
  );
  const quotes = useSyncExternalStore(
    subscribeWorkshop,
    getQuotesSnapshot,
    getServerQuotes
  );
  const workshopContacts = useSyncExternalStore(
    subscribeWorkshop,
    getContactsSnapshot,
    getServerContacts
  );
  const workshopPhones = workshopContacts.map((c) => c.phone);
  const workshopPhone = workshopPhones[0] || DEFAULT_WORKSHOP_PHONE;
  const workshopBrand = useSyncExternalStore(
    subscribeWorkshop,
    getBrandSnapshot,
    getServerBrand
  );

  const updateProducts = useCallback(
    (updater: (prev: Product[]) => Product[]): SaveResult => {
      const current = readStoredProducts();
      const next = updater(current);
      const result = writeStoredProducts(next);
      if (result.ok) {
        cachedProductsRaw = null;
        notifyAll();
        pushAdminStatePatch({ products: next });
      }
      return result;
    },
    []
  );

  const updateCategories = useCallback(
    (updater: (prev: CategoryItem[]) => CategoryItem[]): SaveResult => {
      const current = readStoredCategories();
      const next = updater(current);
      const result = writeStoredCategories(next);
      if (result.ok) {
        cachedCategoriesRaw = null;
        notifyAll();
        pushAdminStatePatch({ categories: next });
      }
      return result;
    },
    []
  );

  const renameCategoryAndProducts = useCallback(
    (
      categoryId: string,
      updated: Omit<CategoryItem, "id">
    ): SaveResult => {
      const currentCats = readStoredCategories();
      const existing = currentCats.find((c) => c.id === categoryId);
      if (!existing) {
        return { ok: false, error: "Category not found." };
      }

      const duplicate = currentCats.find(
        (c) =>
          c.id !== categoryId &&
          c.name.trim().toLowerCase() === updated.name.trim().toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `A category named "${updated.name.trim()}" already exists.`,
        };
      }

      const nextCats = currentCats.map((c) =>
        c.id === categoryId ? { ...c, ...updated, name: updated.name.trim() } : c
      );
      const catRes = writeStoredCategories(nextCats);
      if (!catRes.ok) return catRes;

      let nextProdsPatch: Product[] | undefined;
      if (existing.name !== updated.name.trim()) {
        const currentProds = readStoredProducts();
        const nextProds = currentProds.map((p) =>
          p.category === existing.name
            ? { ...p, category: updated.name.trim() }
            : p
        );
        const prodRes = writeStoredProducts(nextProds);
        if (!prodRes.ok) return prodRes;
        cachedProductsRaw = null;
        nextProdsPatch = nextProds;
      }

      cachedCategoriesRaw = null;
      notifyAll();
      pushAdminStatePatch({
        categories: nextCats,
        ...(nextProdsPatch ? { products: nextProdsPatch } : {}),
      });
      return { ok: true };
    },
    []
  );

  const deleteCategoryAndReassign = useCallback(
    (categoryId: string, reassignToCategoryName?: string): SaveResult => {
      const currentCats = readStoredCategories();
      if (currentCats.length <= 1) {
        return {
          ok: false,
          error: "At least one category must remain in the catalog.",
        };
      }

      const target = currentCats.find((c) => c.id === categoryId);
      if (!target) {
        return { ok: false, error: "Category not found." };
      }

      const remainingCats = currentCats.filter((c) => c.id !== categoryId);
      const fallbackName = reassignToCategoryName || remainingCats[0].name;

      const currentProds = readStoredProducts();
      const affected = currentProds.some((p) => p.category === target.name);
      let nextProdsPatch: Product[] | undefined;
      if (affected) {
        const nextProds = currentProds.map((p) =>
          p.category === target.name ? { ...p, category: fallbackName } : p
        );
        const prodRes = writeStoredProducts(nextProds);
        if (!prodRes.ok) return prodRes;
        cachedProductsRaw = null;
        nextProdsPatch = nextProds;
      }

      const catRes = writeStoredCategories(remainingCats);
      if (!catRes.ok) return catRes;
      cachedCategoriesRaw = null;
      notifyAll();
      pushAdminStatePatch({
        categories: remainingCats,
        ...(nextProdsPatch ? { products: nextProdsPatch } : {}),
      });
      return { ok: true };
    },
    []
  );

  const updateQuotes = useCallback(
    (updater: (prev: QuoteInquiry[]) => QuoteInquiry[]): SaveResult => {
      const current = readStoredQuotes();
      const next = updater(current);
      const result = writeStoredQuotes(next);
      if (result.ok) {
        cachedQuotesRaw = null;
        notifyAll();
        pushAdminStatePatch({ quotes: next });
      }
      return result;
    },
    []
  );

  const updateWorkshopContacts = useCallback(
    (contacts: WorkshopContact[]): SaveResult => {
      const valid = contacts.filter(
        (c) => typeof c.phone === "string" && isValidWorkshopPhone(c.phone)
      );
      if (valid.length === 0) {
        return {
          ok: false,
          error: "At least one valid workshop phone number is required.",
        };
      }
      const normalized = normalizeWorkshopContacts(valid);
      const result = writeStoredContacts(normalized);
      if (result.ok) {
        cachedContactsRaw = null;
        notifyAll();
        pushAdminStatePatch({
          workshopContacts: normalized,
          workshopPhones: normalized.map((c) => c.phone),
          workshopPhone: normalized[0].phone,
        });
      }
      return result;
    },
    []
  );

  const updateWorkshopPhones = useCallback(
    (phones: string[]): SaveResult => {
      const valid = phones.map((p) => p.trim()).filter(isValidWorkshopPhone);
      if (valid.length === 0) {
        return {
          ok: false,
          error: "At least one valid workshop phone number is required.",
        };
      }
      const normalized = normalizeWorkshopPhones(valid);
      const result = writeStoredPhones(normalized);
      if (result.ok) {
        cachedContactsRaw = null;
        notifyAll();
        pushAdminStatePatch({
          workshopPhones: normalized,
          workshopPhone: normalized[0],
        });
      }
      return result;
    },
    []
  );

  const updateWorkshopPhone = useCallback(
    (phone: string): SaveResult => {
      const trimmed = phone.trim();
      if (!isValidWorkshopPhone(trimmed)) {
        return {
          ok: false,
          error: "Please enter a valid workshop phone number.",
        };
      }
      const existing = readStoredPhones();
      return updateWorkshopPhones([trimmed, ...existing.slice(1)]);
    },
    [updateWorkshopPhones]
  );

  const addQuoteInquiry = useCallback(
    (input: {
      customer: string;
      phone: string;
      product: string;
      sku?: string;
      opening: string;
      notes?: string;
    }): { ok: boolean; quote?: QuoteInquiry; error?: string } => {
      const currentQuotes = readStoredQuotes();
      const nextIdNum =
        currentQuotes.reduce((max, q) => {
          const parsed = Number.parseInt(q.id.replace(/\D/g, ""), 10);
          return Number.isNaN(parsed) ? max : Math.max(max, parsed);
        }, 401) + 1;

      const newQuote: QuoteInquiry = {
        id: `Q-${nextIdNum}`,
        customer: input.customer.trim(),
        phone: input.phone.trim(),
        product: input.product.trim(),
        sku: input.sku,
        opening: input.opening.trim() || "Custom site sizing",
        notes: input.notes?.trim(),
        date: new Date().toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
        status: "New",
      };

      const nextQuotes = [newQuote, ...currentQuotes];
      const quoteRes = writeStoredQuotes(nextQuotes);
      if (!quoteRes.ok) {
        return { ok: false, error: quoteRes.error };
      }
      cachedQuotesRaw = null;

      if (input.sku) {
        const nextProducts = readStoredProducts().map((p) =>
          p.sku === input.sku ? { ...p, inquiries: p.inquiries + 1 } : p
        );
        writeStoredProducts(nextProducts);
        cachedProductsRaw = null;
      }

      notifyAll();

      void fetch("/api/workshop/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newQuote),
      }).catch(() => {
        // Offline tolerance
      });

      return { ok: true, quote: newQuote };
    },
    []
  );

  const updateWorkshopBrand = useCallback(
    (brand: { name: string; subheading: string; address: string }): SaveResult => {
      const trimmedName = brand.name.trim();
      const trimmedSub = brand.subheading.trim();
      const trimmedAddr = brand.address.trim();
      if (!trimmedName) {
        return { ok: false, error: "Workshop name cannot be empty." };
      }
      if (!trimmedAddr) {
        return { ok: false, error: "Shop address cannot be empty." };
      }
      const normalized = normalizeWorkshopBrand({
        name: trimmedName,
        subheading: trimmedSub,
        address: trimmedAddr,
      });
      const result = writeStoredBrand(normalized);
      if (result.ok) {
        cachedBrandRaw = null;
        notifyAll();
        pushAdminStatePatch({
          workshopName: normalized.name,
          workshopSubheading: normalized.subheading,
          workshopAddress: normalized.address,
        });
      }
      return result;
    },
    []
  );

  return {
    products,
    categories,
    quotes,
    workshopPhone,
    workshopPhones,
    workshopContacts,
    workshopName: workshopBrand.name,
    workshopSubheading: workshopBrand.subheading,
    workshopAddress: workshopBrand.address,
    updateProducts,
    updateCategories,
    renameCategoryAndProducts,
    deleteCategoryAndReassign,
    updateQuotes,
    updateWorkshopPhone,
    updateWorkshopPhones,
    updateWorkshopContacts,
    updateWorkshopBrand,
    addQuoteInquiry,
  };
}
