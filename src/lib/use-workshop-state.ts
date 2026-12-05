"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  CategoryItem,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_QUOTES,
  DEFAULT_WORKSHOP_PHONE,
  Product,
  QuoteInquiry,
  readStoredCategories,
  readStoredPhone,
  readStoredProducts,
  readStoredQuotes,
  STORAGE_KEYS,
  SYNC_CHANNEL_NAME,
  writeStoredCategories,
  writeStoredPhone,
  writeStoredProducts,
  writeStoredQuotes,
} from "./workshop-store";

export interface SaveResult {
  ok: boolean;
  error?: string;
}

const listeners = new Set<() => void>();
let cachedProductsRaw: string | null = null;
let cachedProductsVal: Product[] = DEFAULT_PRODUCTS;
let cachedCategoriesRaw: string | null = null;
let cachedCategoriesVal: CategoryItem[] = DEFAULT_CATEGORIES;
let cachedQuotesRaw: string | null = null;
let cachedQuotesVal: QuoteInquiry[] = DEFAULT_QUOTES;
let cachedPhoneVal: string = DEFAULT_WORKSHOP_PHONE;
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
      if (
        typeof data.workshopPhone === "string" &&
        data.workshopPhone.trim() &&
        window.localStorage.getItem(STORAGE_KEYS.phone) !==
          data.workshopPhone.trim()
      ) {
        writeStoredPhone(data.workshopPhone.trim());
        changed = true;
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

function getPhoneSnapshot(): string {
  if (typeof window === "undefined") return DEFAULT_WORKSHOP_PHONE;
  cachedPhoneVal = readStoredPhone();
  return cachedPhoneVal;
}

const getServerProducts = () => DEFAULT_PRODUCTS;
const getServerCategories = () => DEFAULT_CATEGORIES;
const getServerQuotes = () => DEFAULT_QUOTES;
const getServerPhone = () => DEFAULT_WORKSHOP_PHONE;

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
  const workshopPhone = useSyncExternalStore(
    subscribeWorkshop,
    getPhoneSnapshot,
    getServerPhone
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

  const updateWorkshopPhone = useCallback((phone: string): SaveResult => {
    const trimmed = phone.trim();
    if (!trimmed) {
      return { ok: false, error: "Phone number cannot be empty." };
    }
    const result = writeStoredPhone(trimmed);
    if (result.ok) {
      notifyAll();
      pushAdminStatePatch({ workshopPhone: trimmed });
    }
    return result;
  }, []);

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

  return {
    products,
    categories,
    quotes,
    workshopPhone,
    updateProducts,
    updateCategories,
    renameCategoryAndProducts,
    deleteCategoryAndReassign,
    updateQuotes,
    updateWorkshopPhone,
    addQuoteInquiry,
  };
}
