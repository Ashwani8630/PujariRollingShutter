"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Contact,
  Factory,
  FolderKanban,
  LogOut,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  Store,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { DrawerDialog } from "./DrawerDialog";
import type { AdminUserRole } from "@/lib/admin-access-types";
import { useWorkshopState } from "@/lib/use-workshop-state";
import {
  buildTelHref,
  buildWhatsAppUrl,
  CategoryItem,
  compressImageFile,
  deriveSkuPrefix,
  GAUGE_OPTIONS,
  generateUniqueSku,
  getCategoryDefaultImage,
  getCategoryDefaultMounting,
  normalizePhoneKey,
  parseLeadDays,
  Product,
  ProductStatus,
  QuoteInquiry,
  QuoteStatus,
  slugifyCategory,
  validateWorkshopPhone,
} from "@/lib/workshop-store";

const QUOTE_STATUS_OPTIONS: QuoteStatus[] = [
  "New",
  "Measured",
  "Quoted",
  "Contacted",
];

const BAR_PALETTE = [
  "bg-light-primary",
  "bg-light-secondary",
  "bg-light-primary-container",
  "bg-light-tertiary",
];

const PRESET_CATEGORY_IMAGES = [
  { label: "Fluted Gate", src: "/images/gate-fluted.jpg" },
  { label: "Lotus Gate", src: "/images/gate-lotus.jpg" },
  { label: "Rolling Shutter", src: "/images/shutter-galvanized.jpg" },
  { label: "Steel Window", src: "/images/window-casement.jpg" },
  { label: "Grille Window", src: "/images/window-grille.jpg" },
  { label: "Louvered Vent", src: "/images/vent-louvered.jpg" },
  { label: "Laser-Cut Vent", src: "/images/vent-geometric.jpg" },
];

interface CurrentAdminUserInfo {
  id: string;
  name: string;
  role: AdminUserRole;
  email: string;
  twoFactorEnabled: boolean;
}

export function AdminClient({
  currentUser,
  twoFactorPaused = true,
  sessionExpiresAt,
}: {
  currentUser?: CurrentAdminUserInfo;
  twoFactorPaused?: boolean;
  sessionExpiresAt?: number;
}) {
  const router = useRouter();

  // Automatically force re-login when the 5-hour session expires (even if the tab stays open)
  useEffect(() => {
    if (!sessionExpiresAt) return;
    const checkExpiry = () => {
      if (Date.now() >= sessionExpiresAt * 1000) {
        router.refresh();
      }
    };
    const msUntilExpiry = Math.max(0, sessionExpiresAt * 1000 - Date.now());
    const timer = window.setTimeout(checkExpiry, msUntilExpiry + 500);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkExpiry();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [sessionExpiresAt, router]);
  const {
    products,
    categories,
    quotes,
    workshopContacts,
    workshopName,
    workshopSubheading,
    workshopAddress,
    updateProducts,
    updateCategories,
    renameCategoryAndProducts,
    deleteCategoryAndReassign,
    updateQuotes,
    updateWorkshopContacts,
    updateWorkshopBrand,
  } = useWorkshopState();

  const [adminFilter, setAdminFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [brandNameDraft, setBrandNameDraft] = useState<string | null>(null);
  const [brandSubDraft, setBrandSubDraft] = useState<string | null>(null);
  const [brandAddressDraft, setBrandAddressDraft] = useState<string | null>(
    null
  );
  const [phoneNameEntry, setPhoneNameEntry] = useState("");
  const [phoneEntry, setPhoneEntry] = useState("");
  const [confirmPhoneEntry, setConfirmPhoneEntry] = useState("");
  const [editingPhoneIndex, setEditingPhoneIndex] = useState<number | null>(
    null
  );
  const [phoneFormError, setPhoneFormError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [banner, setBanner] = useState<{
    message: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!banner) return;
    const ms = banner.isError ? 7000 : 5000;
    const timer = window.setTimeout(() => {
      setBanner(null);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [banner]);

  // Product Drawer State
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<string>(
    categories[0]?.name || "Wall Gate"
  );
  const [formLead, setFormLead] = useState("10–14 days");
  const [formDimensions, setFormDimensions] = useState("");
  const [formGauge, setFormGauge] = useState(GAUGE_OPTIONS[0]);
  const [formFinish, setFormFinish] = useState("Oxidized Bronze");
  const [formMounting, setFormMounting] = useState(
    getCategoryDefaultMounting("Wall Gate", categories)
  );
  const [formStatus, setFormStatus] = useState<ProductStatus>("Published");
  const [formDesc, setFormDesc] = useState("");
  const [formImagePreview, setFormImagePreview] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);

  // Category Drawer State
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null
  );
  const [catName, setCatName] = useState("");
  const [catPlural, setCatPlural] = useState("");
  const [catPrefix, setCatPrefix] = useState("");
  const [catMounting, setCatMounting] = useState("Anchor-bolted wall frame");
  const [catDefaultImage, setCatDefaultImage] = useState(
    "/images/gate-fluted.jpg"
  );

  // Delete confirmation modals
  const [pendingDeleteProduct, setPendingDeleteProduct] =
    useState<Product | null>(null);
  const [pendingDeleteCategory, setPendingDeleteCategory] =
    useState<CategoryItem | null>(null);
  const [reassignTargetCategory, setReassignTargetCategory] =
    useState<string>("");

  const phoneNameFieldId = useId();
  const phoneFieldId = useId();
  const confirmPhoneFieldId = useId();
  const brandNameFieldId = useId();
  const brandSubFieldId = useId();
  const brandAddressFieldId = useId();
  const searchFieldId = useId();
  const tableCaptionId = useId();
  const productDrawerHeadingId = useId();
  const categoryDrawerHeadingId = useId();
  const deleteProductModalHeadingId = useId();
  const deleteCategoryModalHeadingId = useId();

  const resolvedAdminFilter = useMemo(() => {
    if (adminFilter === "All") return "All";
    return categories.some((c) => c.name === adminFilter) ? adminFilter : "All";
  }, [adminFilter, categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        resolvedAdminFilter === "All" || p.category === resolvedAdminFilter;
      const matchQ =
        !q ||
        [p.name, p.sku, p.category, p.finish, p.gauge]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return matchCat && matchQ;
    });
  }, [products, resolvedAdminFilter, searchQuery]);

  // Live analytics derived from actual categories, products, and inquiries
  const analytics = useMemo(() => {
    const published = products.filter((p) => p.status !== "Draft");
    const activeCategories = new Set(published.map((p) => p.category)).size;
    const openQuotes = quotes.filter((q) => q.status !== "Contacted").length;
    const activeFabrication = quotes.filter(
      (q) => q.status === "Measured" || q.status === "Quoted"
    ).length;

    const avgLeadDays =
      published.length > 0
        ? Math.round(
          published.reduce((sum, p) => sum + parseLeadDays(p.leadTime), 0) /
          published.length
        )
        : 0;

    const totalInquiries = products.reduce(
      (sum, p) => sum + (p.inquiries || 0),
      0
    );

    const categoryBreakdown = categories
      .map((cat, idx) => {
        const count = products
          .filter((p) => p.category === cat.name)
          .reduce((sum, p) => sum + (p.inquiries || 0), 0);
        const pct =
          totalInquiries > 0 ? Math.round((count / totalInquiries) * 100) : 0;
        return {
          category: cat.name,
          pluralLabel: cat.pluralLabel,
          count,
          pct,
          barClass: BAR_PALETTE[idx % BAR_PALETTE.length],
        };
      })
      .sort((a, b) => b.count - a.count);

    const finishCounts = new Map<string, number>();
    const gaugeCounts = new Map<string, number>();
    for (const p of products) {
      finishCounts.set(p.finish, (finishCounts.get(p.finish) || 0) + 1);
      gaugeCounts.set(p.gauge, (gaugeCounts.get(p.gauge) || 0) + 1);
    }

    const topFinish = [...finishCounts.entries()].sort(
      (a, b) => b[1] - a[1]
    )[0];
    const topGauge = [...gaugeCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const topProduct = [...products].sort(
      (a, b) => (b.inquiries || 0) - (a.inquiries || 0)
    )[0];
    const handledQuotes = quotes.filter(
      (q) => q.status === "Quoted" || q.status === "Contacted"
    ).length;
    const responseRate =
      quotes.length > 0 ? Math.round((handledQuotes / quotes.length) * 100) : 0;

    return {
      publishedCount: published.length,
      activeCategories,
      openQuotes,
      activeFabrication,
      avgLeadDays,
      totalInquiries,
      categoryBreakdown,
      topFinish,
      topGauge,
      topProduct,
      responseRate,
    };
  }, [products, categories, quotes]);

  const availableGauges = useMemo(() => {
    if (formGauge && !GAUGE_OPTIONS.includes(formGauge)) {
      return [formGauge, ...GAUGE_OPTIONS];
    }
    return GAUGE_OPTIONS;
  }, [formGauge]);

  const productCategoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name);
    if (formCategory && !names.includes(formCategory)) {
      return [formCategory, ...names];
    }
    return names;
  }, [categories, formCategory]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function openNewProductDrawer() {
    const defaultCat = categories[0]?.name || "Wall Gate";
    setEditingSku(null);
    setFormName("");
    setFormCategory(defaultCat);
    setFormLead("10–14 days");
    setFormDimensions("");
    setFormGauge(GAUGE_OPTIONS[0]);
    setFormFinish("Oxidized Bronze");
    setFormMounting(getCategoryDefaultMounting(defaultCat, categories));
    setFormStatus("Published");
    setFormDesc("");
    setFormImagePreview(null);
    setProductDrawerOpen(true);
  }

  function openEditProductDrawer(product: Product) {
    setEditingSku(product.sku);
    setFormName(product.name);
    setFormCategory(product.category);
    setFormLead(product.leadTime || "10–14 days");
    setFormDimensions(product.dimensions);
    setFormGauge(product.gauge);
    setFormFinish(product.finish);
    setFormMounting(
      product.mounting ||
      getCategoryDefaultMounting(product.category, categories)
    );
    setFormStatus(product.status || "Published");
    setFormDesc(product.description || "");
    setFormImagePreview(product.image);
    setProductDrawerOpen(true);
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    try {
      const compressed = await compressImageFile(file);
      setFormImagePreview(compressed);
      setBanner({
        message: "Product photo ready. Click Save Product to apply.",
      });
    } catch (err) {
      setBanner({
        message:
          err instanceof Error ? err.message : "Could not process image file.",
        isError: true,
      });
    } finally {
      setPhotoUploading(false);
    }
  }

  function handleProductSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formName.trim() || !formDimensions.trim() || !formLead.trim()) {
      return;
    }

    if (editingSku) {
      const res = updateProducts((prev) =>
        prev.map((p) =>
          p.sku === editingSku
            ? {
              ...p,
              name: formName.trim(),
              category: formCategory,
              leadTime: formLead.trim(),
              dimensions: formDimensions.trim(),
              gauge: formGauge,
              finish: formFinish.trim() || "Oxidized Bronze",
              mounting:
                formMounting.trim() ||
                getCategoryDefaultMounting(formCategory, categories),
              status: formStatus,
              description: formDesc.trim(),
              image: formImagePreview || p.image,
            }
            : p
        )
      );

      if (!res.ok) {
        setBanner({ message: res.error || "Save failed.", isError: true });
        return;
      }

      setProductDrawerOpen(false);
      setBanner({ message: `Updated "${formName.trim()}" (${editingSku}).` });
    } else {
      const newSku = generateUniqueSku(formCategory, products, categories);
      const newProduct: Product = {
        sku: newSku,
        name: formName.trim(),
        category: formCategory,
        price: 0,
        dimensions: formDimensions.trim(),
        gauge: formGauge,
        finish: formFinish.trim() || "Oxidized Bronze",
        mounting:
          formMounting.trim() ||
          getCategoryDefaultMounting(formCategory, categories),
        status: formStatus,
        inquiries: 0,
        leadTime: formLead.trim(),
        image:
          formImagePreview || getCategoryDefaultImage(formCategory, categories),
        contain: false,
        description:
          formDesc.trim() || "Custom-fabricated steel wall assembly.",
      };

      const res = updateProducts((prev) => [newProduct, ...prev]);
      if (!res.ok) {
        setBanner({ message: res.error || "Save failed.", isError: true });
        return;
      }

      setProductDrawerOpen(false);
      setBanner({
        message: `Registered "${newProduct.name}" (${newSku}) to the catalog.`,
      });
    }
  }

  // Category CRUD Handlers
  function openNewCategoryDrawer() {
    setEditingCategoryId(null);
    setCatName("");
    setCatPlural("");
    setCatPrefix("");
    setCatMounting("Anchor-bolted wall frame");
    setCatDefaultImage("/images/gate-fluted.jpg");
    setCategoryDrawerOpen(true);
  }

  function openEditCategoryDrawer(cat: CategoryItem) {
    setEditingCategoryId(cat.id);
    setCatName(cat.name);
    setCatPlural(cat.pluralLabel);
    setCatPrefix(cat.skuPrefix);
    setCatMounting(cat.defaultMounting);
    setCatDefaultImage(cat.defaultImage);
    setCategoryDrawerOpen(true);
  }

  function handleCategorySave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = catName.trim();
    if (!trimmedName) return;

    const pluralLabel = catPlural.trim() || `${trimmedName}s`;
    const skuPrefix = (
      catPrefix.trim() || deriveSkuPrefix(trimmedName)
    ).toUpperCase();
    const defaultMounting = catMounting.trim() || "Anchor-bolted wall frame";

    if (editingCategoryId) {
      const res = renameCategoryAndProducts(editingCategoryId, {
        name: trimmedName,
        pluralLabel,
        skuPrefix,
        defaultMounting,
        defaultImage: catDefaultImage,
      });

      if (!res.ok) {
        setBanner({
          message: res.error || "Failed to update category.",
          isError: true,
        });
        return;
      }
      setCategoryDrawerOpen(false);
      setBanner({ message: `Category "${trimmedName}" updated.` });
    } else {
      const duplicate = categories.some(
        (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
        setBanner({
          message: `A category named "${trimmedName}" already exists.`,
          isError: true,
        });
        return;
      }

      const baseSlug = slugifyCategory(trimmedName) || "category";
      const existingIds = new Set(categories.map((c) => c.id));
      let newId = baseSlug;
      let idx = 2;
      while (existingIds.has(newId)) {
        newId = `${baseSlug}-${idx}`;
        idx += 1;
      }

      const newCategory: CategoryItem = {
        id: newId,
        name: trimmedName,
        pluralLabel,
        skuPrefix,
        defaultMounting,
        defaultImage: catDefaultImage,
      };

      const res = updateCategories((prev) => [...prev, newCategory]);
      if (!res.ok) {
        setBanner({
          message: res.error || "Failed to add category.",
          isError: true,
        });
        return;
      }
      setCategoryDrawerOpen(false);
      setBanner({ message: `Added category "${trimmedName}" to catalog.` });
    }
  }

  function requestDeleteCategory(cat: CategoryItem) {
    if (categories.length <= 1) {
      setBanner({
        message: "At least one category must remain in the catalog.",
        isError: true,
      });
      return;
    }
    const fallback = categories.find((c) => c.id !== cat.id)?.name || "";
    setReassignTargetCategory(fallback);
    setPendingDeleteCategory(cat);
  }

  function confirmDeleteCategory() {
    if (!pendingDeleteCategory) return;
    const target = pendingDeleteCategory;
    const res = deleteCategoryAndReassign(target.id, reassignTargetCategory);
    setPendingDeleteCategory(null);
    if (!res.ok) {
      setBanner({
        message: res.error || "Failed to delete category.",
        isError: true,
      });
      return;
    }
    if (adminFilter === target.name) {
      setAdminFilter("All");
    }
    setBanner({ message: `Deleted category "${target.name}".` });
  }

  function toggleProductStatus(product: Product) {
    const nextStatus: ProductStatus =
      product.status === "Draft" ? "Published" : "Draft";
    const res = updateProducts((prev) =>
      prev.map((p) =>
        p.sku === product.sku ? { ...p, status: nextStatus } : p
      )
    );
    if (!res.ok) {
      setBanner({
        message: res.error || "Failed to update status.",
        isError: true,
      });
      return;
    }
    setBanner({ message: `${product.name} is now ${nextStatus}.` });
  }

  function confirmDeleteProduct() {
    if (!pendingDeleteProduct) return;
    const target = pendingDeleteProduct;
    const res = updateProducts((prev) =>
      prev.filter((p) => p.sku !== target.sku)
    );
    setPendingDeleteProduct(null);
    if (!res.ok) {
      setBanner({
        message: res.error || "Failed to delete product.",
        isError: true,
      });
      return;
    }
    setBanner({ message: `Removed "${target.name}" from catalog.` });
  }

  function updateQuoteStatus(quote: QuoteInquiry, status: QuoteStatus) {
    const res = updateQuotes((prev) =>
      prev.map((q) => (q.id === quote.id ? { ...q, status } : q))
    );
    if (!res.ok) {
      setBanner({
        message: res.error || "Failed to update inquiry.",
        isError: true,
      });
      return;
    }
    setBanner({
      message: `Inquiry ${quote.id} for ${quote.customer} marked as ${status}.`,
    });
  }

  function handlePhoneSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPhoneFormError(null);

    const contactName = phoneNameEntry.trim().slice(0, 60);
    const first = phoneEntry.trim();
    const second = confirmPhoneEntry.trim();

    const phoneCheck = validateWorkshopPhone(first);
    if (!phoneCheck.valid) {
      setPhoneFormError(
        phoneCheck.error || "Please enter a valid mobile number (at least 10 digits)."
      );
      return;
    }

    if (!second) {
      setPhoneFormError(
        "Please enter the mobile number a second time to confirm."
      );
      return;
    }

    if (normalizePhoneKey(first) !== normalizePhoneKey(second)) {
      setPhoneFormError(
        "Declined: both entered phone numbers do not match. Please enter the exact same number twice."
      );
      return;
    }

    const candidateKey = normalizePhoneKey(first);
    const duplicateIdx = workshopContacts.findIndex(
      (c, idx) =>
        idx !== editingPhoneIndex && normalizePhoneKey(c.phone) === candidateKey
    );
    if (duplicateIdx !== -1) {
      setPhoneFormError(
        `Number "${first}" is already in the workshop contact list.`
      );
      return;
    }

    const entry = contactName ? { name: contactName, phone: first } : { phone: first };
    const nextContacts =
      editingPhoneIndex !== null
        ? workshopContacts.map((c, idx) =>
            idx === editingPhoneIndex ? entry : c
          )
        : [...workshopContacts, entry];

    const res = updateWorkshopContacts(nextContacts);
    if (!res.ok) {
      setPhoneFormError(res.error || "Could not save workshop phone number.");
      return;
    }

    const wasEdit = editingPhoneIndex !== null;
    setPhoneNameEntry("");
    setPhoneEntry("");
    setConfirmPhoneEntry("");
    setEditingPhoneIndex(null);
    setPhoneFormError(null);
    const displayLabel = contactName ? `${contactName} (${first})` : first;
    setBanner({
      message: wasEdit
        ? `Updated workshop contact to ${displayLabel}.`
        : `Added workshop contact ${displayLabel}.`,
    });
  }

  function startEditPhone(index: number) {
    const target = workshopContacts[index];
    setEditingPhoneIndex(index);
    setPhoneNameEntry(target?.name || "");
    setPhoneEntry(target?.phone || "");
    setConfirmPhoneEntry("");
    setPhoneFormError(null);
  }

  function cancelEditPhone() {
    setEditingPhoneIndex(null);
    setPhoneNameEntry("");
    setPhoneEntry("");
    setConfirmPhoneEntry("");
    setPhoneFormError(null);
  }

  function handleMakePrimaryPhone(index: number) {
    if (index <= 0 || index >= workshopContacts.length) return;
    const chosen = workshopContacts[index];
    const reordered = [
      chosen,
      ...workshopContacts.filter((_, idx) => idx !== index),
    ];
    const res = updateWorkshopContacts(reordered);
    if (!res.ok) {
      setBanner({
        message: res.error || "Could not reorder phone numbers.",
        isError: true,
      });
      return;
    }
    cancelEditPhone();
    setBanner({
      message: `${chosen.name ? `${chosen.name} (${chosen.phone})` : chosen.phone} is now the primary workshop number.`,
    });
  }

  function handleRemovePhone(index: number) {
    if (workshopContacts.length <= 1) {
      setBanner({
        message: "At least 1 workshop phone number must remain.",
        isError: true,
      });
      return;
    }
    const target = workshopContacts[index];
    const nextContacts = workshopContacts.filter((_, idx) => idx !== index);
    const res = updateWorkshopContacts(nextContacts);
    if (!res.ok) {
      setBanner({
        message: res.error || "Could not remove phone number.",
        isError: true,
      });
      return;
    }
    if (editingPhoneIndex === index) {
      cancelEditPhone();
    } else if (editingPhoneIndex !== null && editingPhoneIndex > index) {
      setEditingPhoneIndex(editingPhoneIndex - 1);
    }
    setBanner({
      message: `Removed ${target.name ? `${target.name} (${target.phone})` : target.phone} from workshop contact numbers.`,
    });
  }

  function handlePhoneBlockPaste(
    e: React.ClipboardEvent<HTMLInputElement> | React.DragEvent<HTMLInputElement>
  ) {
    e.preventDefault();
    setPhoneFormError(
      "Can't paste number! Please type the mobile number manually in both fields."
    );
  }

  function handlePhoneBeforeInput(e: React.FormEvent<HTMLInputElement>) {
    const native = e.nativeEvent as InputEvent | undefined;
    const inputType = native?.inputType || "";
    if (
      inputType === "insertFromPaste" ||
      inputType === "insertFromPasteAsQuotation" ||
      inputType === "insertFromDrop"
    ) {
      e.preventDefault();
      setPhoneFormError(
        "Can't paste number! Please type the mobile number manually in both fields."
      );
    }
  }

  const brandNameInput = brandNameDraft ?? workshopName;
  const brandSubInput = brandSubDraft ?? workshopSubheading;
  const brandAddressInput = brandAddressDraft ?? workshopAddress;

  function handleBrandSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!brandNameInput.trim()) {
      setBanner({
        message: "Workshop name cannot be empty.",
        isError: true,
      });
      return;
    }
    if (!brandAddressInput.trim()) {
      setBanner({
        message: "Shop address cannot be empty.",
        isError: true,
      });
      return;
    }
    const res = updateWorkshopBrand({
      name: brandNameInput,
      subheading: brandSubInput,
      address: brandAddressInput,
    });
    if (!res.ok) {
      setBanner({
        message: res.error || "Could not update workshop details.",
        isError: true,
      });
      return;
    }
    setBrandNameDraft(null);
    setBrandSubDraft(null);
    setBrandAddressDraft(null);
    setBanner({
      message: "Updated workshop name, navbar subheading, and shop address.",
    });
  }

  function handleResetSubheadingToCategories() {
    setBrandSubDraft(categories.map((c) => c.pluralLabel).join(" · "));
    setBanner({
      message: "Subheading populated from category names. Click Save Details to apply.",
    });
  }

  const pendingCategoryProductCount = pendingDeleteCategory
    ? products.filter((p) => p.category === pendingDeleteCategory.name).length
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Top Admin Bar */}
      <header className="md:sticky md:top-0 z-30 border-b border-light-outline-variant bg-light-surface">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-sm md:py-gutter-md flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
            <div className="w-9 h-9 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
              {deriveSkuPrefix(workshopName)}
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
                <h1 className="font-headline text-title-md text-light-on-surface truncate">
                  {workshopName}
                </h1>
                <span className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-variant text-light-on-surface-variant font-mono text-mono-sm shrink-0">
                  {currentUser?.role ? currentUser.role.toUpperCase() : "ADMIN"}
                  {twoFactorPaused ? " · OTP" : " · 2FA"}
                </span>
              </div>
              <div className="flex items-center gap-gutter-sm min-w-0">
                {currentUser && (
                  <span className="font-mono text-mono-sm text-light-secondary truncate">
                    {currentUser.name} · {currentUser.email}
                  </span>
                )}
                <span className="hidden lg:inline font-mono text-mono-sm text-light-on-surface-variant truncate">
                  · Catalog · Categories · Inquiries
                </span>
              </div>
            </div>
          </div>

          <nav
            aria-label="Admin actions"
            className="flex items-center justify-between md:justify-end gap-gutter-xs sm:gap-gutter-sm shrink-0 flex-nowrap"
          >
            <Link
              href="/"
              className="min-h-[42px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 ease-state-change whitespace-nowrap shrink-0"
            >
              <Store
                className="w-4 h-4 text-light-primary shrink-0"
                aria-hidden="true"
              />
              <span className="font-label text-label-md">
                <span className="sm:hidden">Catalog</span>
                <span className="hidden sm:inline xl:hidden">View Catalog</span>
                <span className="hidden xl:inline">View Customer Catalog</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={openNewProductDrawer}
              className="min-h-[42px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-md sm:text-label-lg">
                <span className="sm:hidden">Product</span>
                <span className="hidden sm:inline">Register Product</span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="min-h-[42px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container transition-colors duration-120 ease-state-change disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-md">
                {signingOut ? "..." : "Lock"}
                <span className="hidden sm:inline"> Admin</span>
              </span>
            </button>
          </nav>
        </div>
      </header>

      {/* Mobile Quick-Jump Strip */}
      <nav
        aria-label="Mobile section navigation"
        className="md:hidden sticky top-0 z-20 border-b border-light-outline-variant bg-light-surface/95 backdrop-blur-sm px-gutter-md py-gutter-xs overflow-x-auto"
      >
        <div className="flex items-center gap-gutter-xs min-w-max">
          {[
            { href: "#overview", label: "Overview" },
            { href: "#categories", label: "Categories" },
            { href: "#products", label: "Products" },
            { href: "#inquiries", label: "Inquiries" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-gutter-md py-gutter-xs min-h-[36px] inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low"
            >
              {item.label}
            </a>
          ))}
        </div>
      </nav>

      {/* Main Admin Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg md:py-gutter-xl flex flex-col gap-gutter-lg md:gap-gutter-xl">
        {/* Workshop Brand & Navbar Subheading Settings */}
        <section
          aria-labelledby="workshop-brand-heading"
          className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
              {deriveSkuPrefix(brandNameInput)}
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h2
                id="workshop-brand-heading"
                className="font-title text-title-md text-light-on-surface"
              >
                Workshop Name, Subheading &amp; Shop Address
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Customize the main workshop title, navbar subheading, and shop
                address shown to customers.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleBrandSave}
            className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-end"
          >
            <div className="md:col-span-6 flex flex-col gap-gutter-xs">
              <label
                htmlFor={brandNameFieldId}
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Workshop Name *
              </label>
              <input
                id={brandNameFieldId}
                type="text"
                required
                maxLength={100}
                value={brandNameInput}
                onChange={(e) => setBrandNameDraft(e.target.value)}
                placeholder="Pujari Rolling Shutter & Labour Works"
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="md:col-span-6 flex flex-col gap-gutter-xs">
              <label
                htmlFor={brandSubFieldId}
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Subheading (under workshop name)
              </label>
              <input
                id={brandSubFieldId}
                type="text"
                maxLength={160}
                value={brandSubInput}
                onChange={(e) => setBrandSubDraft(e.target.value)}
                placeholder="Wall Gates · Rolling Shutters · Steel Windows · Light Vents"
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[14px] sm:text-mono-sm focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="md:col-span-10 flex flex-col gap-gutter-xs">
              <label
                htmlFor={brandAddressFieldId}
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Shop Address &amp; Hours *
              </label>
              <input
                id={brandAddressFieldId}
                type="text"
                required
                maxLength={200}
                value={brandAddressInput}
                onChange={(e) => setBrandAddressDraft(e.target.value)}
                placeholder="Unit 14, Foundry Industrial Yard · Mon–Sat 8:00 AM – 6:00 PM"
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="md:col-span-2 flex flex-wrap md:flex-nowrap items-center gap-gutter-xs">
              <button
                type="submit"
                disabled={
                  brandNameInput.trim() === workshopName &&
                  brandSubInput.trim() === workshopSubheading &&
                  brandAddressInput.trim() === workshopAddress
                }
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-120 ease-state-change disabled:opacity-55 whitespace-nowrap"
              >
                Save Details
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Preview: {brandNameInput.trim() || "Workshop Name"}
              {brandSubInput.trim() ? ` — ${brandSubInput.trim()}` : ""}
            </span>
            <button
              type="button"
              onClick={handleResetSubheadingToCategories}
              className="font-label text-label-sm text-light-secondary hover:underline"
            >
              Use category names as subheading
            </button>
          </div>
        </section>

        {/* Workshop Mobile & WhatsApp Numbers Settings */}
        <section
          aria-labelledby="workshop-contact-heading"
          className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className="w-10 h-10 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <h2
                  id="workshop-contact-heading"
                  className="font-title text-title-md text-light-on-surface"
                >
                  Workshop Mobile &amp; WhatsApp Numbers
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  All listed numbers appear on the customer catalog. Enter a
                  valid mobile number (at least 10 digits) twice to confirm
                  before adding or updating.
                </p>
              </div>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
              {workshopContacts.length}{" "}
              {workshopContacts.length === 1
                ? "number active"
                : "numbers active"}
            </span>
          </div>

          {/* Saved Numbers List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            {workshopContacts.map((contact, idx) => (
              <div
                key={`${contact.phone}-${idx}`}
                className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm"
              >
                <div className="flex items-center gap-gutter-xs min-w-0 flex-wrap">
                  <Phone
                    className="w-4 h-4 text-light-primary shrink-0"
                    aria-hidden="true"
                  />
                  {contact.name && (
                    <span className="font-label text-label-md text-light-on-surface truncate">
                      {contact.name} ·
                    </span>
                  )}
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums truncate">
                    {contact.phone}
                  </span>
                  {idx === 0 && (
                    <span className="px-gutter-xs py-0.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container font-mono text-mono-sm shrink-0">
                      Primary
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-gutter-xs">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleMakePrimaryPhone(idx)}
                      className="min-h-[34px] px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-sm"
                    >
                      Make Primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEditPhone(idx)}
                    className="min-h-[34px] inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-sm"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={workshopContacts.length <= 1}
                    onClick={() => handleRemovePhone(idx)}
                    aria-label={`Remove phone number ${contact.phone}`}
                    className="min-h-[34px] inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container font-label text-label-sm disabled:opacity-45"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add / Update Number Form (Enter 2 times to verify) */}
          <form
            onSubmit={handlePhoneSubmit}
            className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                {editingPhoneIndex !== null
                  ? `Update Number #${editingPhoneIndex + 1} (${workshopContacts[editingPhoneIndex]?.phone})`
                  : "Add Another Mobile / WhatsApp Number"}
              </span>
              {phoneEntry.trim() && confirmPhoneEntry.trim() && (
                <span
                  className={`font-mono text-mono-sm ${normalizePhoneKey(phoneEntry) ===
                      normalizePhoneKey(confirmPhoneEntry)
                      ? "text-light-secondary"
                      : "text-light-error"
                    }`}
                >
                  {normalizePhoneKey(phoneEntry) ===
                    normalizePhoneKey(confirmPhoneEntry)
                    ? "Numbers match"
                    : "Numbers do not match"}
                </span>
              )}
            </div>

            {phoneFormError && (
              <div
                role="alert"
                className="rounded-sm border border-light-error bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-xs flex items-center gap-gutter-xs font-body text-body-sm"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{phoneFormError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-end">
              <div className="md:col-span-3 flex flex-col gap-gutter-xs">
                <label
                  htmlFor={phoneNameFieldId}
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  Applicant / Person Name (Optional)
                </label>
                <input
                  id={phoneNameFieldId}
                  type="text"
                  maxLength={60}
                  value={phoneNameEntry}
                  onChange={(e) => {
                    setPhoneNameEntry(e.target.value);
                    setPhoneFormError(null);
                  }}
                  placeholder="e.g. Rajesh Pujari"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="md:col-span-3 flex flex-col gap-gutter-xs">
                <label
                  htmlFor={phoneFieldId}
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  1. Enter Mobile Number *
                </label>
                <input
                  id={phoneFieldId}
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  required
                  value={phoneEntry}
                  onBeforeInput={handlePhoneBeforeInput}
                  onPaste={handlePhoneBlockPaste}
                  onDrop={handlePhoneBlockPaste}
                  onChange={(e) => {
                    setPhoneEntry(e.target.value);
                    setPhoneFormError(null);
                  }}
                  placeholder="+91 98220 23489"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] sm:text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="md:col-span-3 flex flex-col gap-gutter-xs">
                <label
                  htmlFor={confirmPhoneFieldId}
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  2. Re-enter Number to Confirm *
                </label>
                <input
                  id={confirmPhoneFieldId}
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  required
                  value={confirmPhoneEntry}
                  onBeforeInput={handlePhoneBeforeInput}
                  onPaste={handlePhoneBlockPaste}
                  onDrop={handlePhoneBlockPaste}
                  onChange={(e) => {
                    setConfirmPhoneEntry(e.target.value);
                    setPhoneFormError(null);
                  }}
                  placeholder="Re-type exact same number"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] sm:text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="md:col-span-3 flex flex-wrap items-center gap-gutter-xs">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:opacity-90 font-label text-label-lg transition-opacity duration-120 ease-state-change"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {editingPhoneIndex !== null ? "Save Number" : "Add Number"}
                </button>
                {editingPhoneIndex !== null && (
                  <button
                    type="button"
                    onClick={cancelEditPhone}
                    className="min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </form>
        </section>

        {/* Live KPI Overview Strip */}
        <section
          id="overview"
          aria-label="Workshop overview"
          className="scroll-mt-16 grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm sm:gap-gutter-md items-stretch"
        >
          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Published Products
              </span>
              <Package
                className="w-5 h-5 text-light-primary"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg-mobile text-light-on-surface tabular-nums">
                {analytics.publishedCount}
              </span>
              <span className="font-mono text-mono-sm text-light-secondary">
                {analytics.activeCategories} of {categories.length} categories
              </span>
            </div>
          </article>

          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Open Contact Inquiries
              </span>
              <Contact
                className="w-5 h-5 text-light-secondary"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg-mobile text-light-on-surface tabular-nums">
                {analytics.openQuotes}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                {analytics.openQuotes === 0 ? "All contacted" : "Awaiting reply"}
              </span>
            </div>
          </article>

          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Jobs In Fabrication
              </span>
              <Factory
                className="w-5 h-5 text-light-primary"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg-mobile text-light-on-surface tabular-nums">
                {analytics.activeFabrication}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                Avg {analytics.avgLeadDays}d lead
              </span>
            </div>
          </article>

          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Total Catalog Inquiries
              </span>
              <TrendingUp
                className="w-5 h-5 text-light-secondary"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg-mobile text-light-on-surface tabular-nums">
                {analytics.totalInquiries}
              </span>
              <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
                {quotes.length} queued leads
              </span>
            </div>
          </article>
        </section>

        {/* Category Management Section */}
        <section
          id="categories"
          aria-labelledby="category-manager-heading"
          className="scroll-mt-16 rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden"
        >
          <div className="p-gutter-md sm:p-gutter-lg border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className="w-10 h-10 rounded-sm bg-light-surface-variant text-light-on-surface-variant flex items-center justify-center shrink-0">
                <FolderKanban className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="category-manager-heading"
                  className="font-title text-title-lg text-light-on-surface"
                >
                  Category Manager
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Add, edit, or delete catalog categories (e.g. Wall Gate,
                  Light Vent). Changes sync immediately to customer filters.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openNewCategoryDrawer}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm border border-light-primary bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-variant font-label text-label-lg transition-colors duration-120 ease-state-change shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Category
            </button>
          </div>

          <div className="p-gutter-md sm:p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            {categories.map((cat) => {
              const itemCount = products.filter(
                (p) => p.category === cat.name
              ).length;
              return (
                <article
                  key={cat.id}
                  className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                        SKU Prefix: {cat.skuPrefix}
                      </span>
                      <h3 className="font-title text-title-md text-light-on-surface">
                        {cat.name}
                      </h3>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Filter tab: {cat.pluralLabel}
                      </span>
                    </div>
                    <span className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-on-surface tabular-nums shrink-0">
                      {itemCount} {itemCount === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => openEditCategoryDrawer(cat)}
                      aria-label={`Edit category ${cat.name}`}
                      className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteCategory(cat)}
                      aria-label={`Delete category ${cat.name}`}
                      className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container font-label text-label-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Analysis Row: Dynamic Category Demand & Spec Breakdown */}
        <section
          aria-label="Catalog and inquiry analysis"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch"
        >
          <article className="lg:col-span-7 h-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col justify-between gap-gutter-lg">
            <header className="flex items-center justify-between gap-gutter-md">
              <div>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Customer Inquiries by Category
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Live distribution across catalog products &amp; form requests
                </p>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {analytics.totalInquiries} total
              </span>
            </header>

            <div className="flex flex-col gap-gutter-md">
              {analytics.categoryBreakdown.map((item) => (
                <div key={item.category} className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-light-on-surface">
                      {item.pluralLabel}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {item.count}{" "}
                      {item.count === 1 ? "inquiry" : "inquiries"} · {item.pct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.barClass}`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="lg:col-span-5 h-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <header>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Top Catalog Specs
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Helps plan raw steel stock &amp; powder-coat runs
              </p>
            </header>

            <dl className="flex flex-col divide-y divide-light-outline-variant">
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                <dt className="font-body text-body-md text-light-on-surface">
                  {analytics.topFinish?.[0] || "Oxidized Bronze"}
                </dt>
                <dd className="font-mono text-mono-md text-light-primary tabular-nums">
                  {analytics.topFinish?.[1] || 0} designs
                </dd>
              </div>
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                <dt className="font-body text-body-md text-light-on-surface">
                  {analytics.topGauge?.[0] || "14G Steel"}
                </dt>
                <dd className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {analytics.topGauge?.[1] || 0} builds
                </dd>
              </div>
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                <dt className="font-body text-body-md text-light-on-surface">
                  {analytics.topProduct
                    ? `${analytics.topProduct.name} (${analytics.topProduct.sku})`
                    : "Top Product"}
                </dt>
                <dd className="font-mono text-mono-md text-light-secondary tabular-nums">
                  {analytics.topProduct?.inquiries || 0} inquiries
                </dd>
              </div>
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                <dt className="font-body text-body-md text-light-on-surface">
                  Quoted / Contacted Rate
                </dt>
                <dd className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {analytics.responseRate}%
                </dd>
              </div>
            </dl>
          </article>
        </section>

        {/* Product Registry Table */}
        <section
          id="products"
          aria-labelledby={tableCaptionId}
          className="scroll-mt-16 rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden"
        >
          <div className="p-gutter-md sm:p-gutter-lg border-b border-light-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
            <div>
              <h2
                id={tableCaptionId}
                className="font-title text-title-lg text-light-on-surface"
              >
                Product Registry
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Add, edit, or hide products shown on the customer catalog.
              </p>
            </div>

            <search className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-gutter-sm w-full lg:w-auto">
              <div
                className="flex items-center gap-gutter-xs overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap"
                role="group"
                aria-label="Filter inventory by category"
              >
                <button
                  type="button"
                  aria-pressed={resolvedAdminFilter === "All"}
                  onClick={() => setAdminFilter("All")}
                  className={`shrink-0 min-h-[38px] px-gutter-md py-gutter-xs rounded-full border font-label text-label-md transition-colors duration-120 ease-state-change ${resolvedAdminFilter === "All"
                    ? "bg-light-primary text-light-on-primary border-light-primary"
                    : "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low"
                    }`}
                >
                  All
                </button>
                {categories.map((cat) => {
                  const active = resolvedAdminFilter === cat.name;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAdminFilter(cat.name)}
                      className={`shrink-0 min-h-[38px] px-gutter-md py-gutter-xs rounded-full border font-label text-label-md transition-colors duration-120 ease-state-change ${active
                        ? "bg-light-primary text-light-on-primary border-light-primary"
                        : "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low"
                        }`}
                    >
                      {cat.pluralLabel}
                    </button>
                  );
                })}
              </div>

              <div className="relative flex items-center w-full sm:w-56">
                <label htmlFor={searchFieldId} className="visually-hidden">
                  Search registered products
                </label>
                <Search
                  className="w-4 h-4 text-light-on-surface-variant absolute left-gutter-sm pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id={searchFieldId}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Search SKU or name..."
                  className="w-full min-h-[42px] pl-9 pr-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </search>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby={tableCaptionId}
            className="table-wrapper"
          >
            <table className="responsive-inventory-table w-full text-left border-collapse">
              <caption className="visually-hidden">
                Registered workshop products inventory
              </caption>
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  <th
                    scope="col"
                    className="px-gutter-lg py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase"
                  >
                    Product
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase"
                  >
                    Category
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase"
                  >
                    Gauge &amp; Opening
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase"
                  >
                    Lead Time
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase"
                  >
                    Inquiries
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-lg py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase text-right"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      No registered products match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr
                      key={p.sku}
                      className="hover:bg-light-surface-container-low transition-colors duration-120 ease-state-change"
                    >
                      <th
                        scope="row"
                        className="px-gutter-lg py-gutter-md font-normal"
                      >
                        <div className="flex items-center gap-gutter-md">
                          <div className="w-12 h-9 relative rounded-sm overflow-hidden border border-light-outline-variant bg-light-surface-container-low shrink-0">
                            <Image
                              src={p.image}
                              alt={p.name}
                              fill
                              sizes="48px"
                              unoptimized={p.image.startsWith("data:")}
                              className="object-cover"
                            />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-title text-title-md text-light-on-surface">
                              {p.name}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant">
                              {p.sku} · {p.finish}
                            </span>
                          </div>
                        </div>
                      </th>
                      <td
                        data-label="Category"
                        className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface"
                      >
                        {p.category}
                      </td>
                      <td
                        data-label="Gauge & Opening"
                        className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-on-surface-variant tabular-nums"
                      >
                        {p.gauge} · {p.dimensions}
                      </td>
                      <td
                        data-label="Lead Time"
                        className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-on-surface tabular-nums"
                      >
                        {p.leadTime}
                      </td>
                      <td
                        data-label="Inquiries"
                        className="px-gutter-md py-gutter-md font-mono text-mono-md text-light-on-surface tabular-nums"
                      >
                        {p.inquiries}
                      </td>
                      <td
                        data-label="Status"
                        className="px-gutter-md py-gutter-md"
                      >
                        <button
                          type="button"
                          onClick={() => toggleProductStatus(p)}
                          aria-label={`Toggle visibility for ${p.name}, currently ${p.status}`}
                          className={`px-gutter-sm py-gutter-xs rounded-sm font-mono text-mono-sm ${p.status === "Draft"
                            ? "bg-light-surface-container text-light-on-surface-variant"
                            : "bg-light-secondary-container text-light-on-secondary-container"
                            }`}
                        >
                          {p.status}
                        </button>
                      </td>
                      <td className="px-gutter-lg py-gutter-md text-right">
                        <div className="inline-flex items-center gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => openEditProductDrawer(p)}
                            aria-label={`Edit ${p.name}`}
                            className="min-h-[38px] px-gutter-md sm:px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteProduct(p)}
                            aria-label={`Remove ${p.name}`}
                            className="min-h-[38px] px-gutter-md sm:px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container font-label text-label-md"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Customer Contact Inquiries */}
        <section
          id="inquiries"
          aria-label="Incoming customer contact inquiries"
          className="scroll-mt-16 rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden"
        >
          <div className="p-gutter-lg border-b border-light-outline-variant flex items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Incoming Contact Inquiries
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Track wall measurements, reply on WhatsApp, and update inquiry
                progress.
              </p>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {quotes.length} total
            </span>
          </div>

          <div className="divide-y divide-light-outline-variant">
            {quotes.length === 0 ? (
              <div className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                No customer inquiries yet. Inquiries submitted on the catalog
                page appear here automatically.
              </div>
            ) : (
              quotes.map((q) => {
                const replyHref = buildWhatsAppUrl(
                  q.phone,
                  `Hello ${q.customer}, regarding your inquiry (${q.id}) at Pujari Rolling Shutter & Labour Works for ${q.product} (Opening: ${q.opening})...`
                );
                return (
                  <div
                    key={q.id}
                    className="p-gutter-md sm:p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {q.id}
                        </span>
                        <span className="font-title text-title-md text-light-on-surface">
                          {q.customer}
                        </span>
                        <a
                          href={buildTelHref(q.phone)}
                          className="font-mono text-mono-sm text-light-secondary hover:underline tabular-nums"
                        >
                          {q.phone}
                        </a>
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-sm font-mono text-mono-sm ${q.status === "Contacted"
                            ? "bg-light-secondary-container text-light-on-secondary-container"
                            : "bg-light-surface-variant text-light-on-surface-variant"
                            }`}
                        >
                          {q.status}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                        {q.product} · Opening: {q.opening} · {q.date}
                      </p>
                      {q.notes && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Note: {q.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <a
                        href={replyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                      >
                        <MessageCircle
                          className="w-4 h-4 text-light-secondary"
                          aria-hidden="true"
                        />
                        WhatsApp
                      </a>

                      <label className="inline-flex items-center gap-gutter-xs">
                        <span className="visually-hidden">
                          Status for {q.customer}
                        </span>
                        <select
                          value={q.status}
                          onChange={(e) =>
                            updateQuoteStatus(q, e.target.value as QuoteStatus)
                          }
                          className="min-h-[40px] px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                        >
                          {QUOTE_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>

                      {q.status !== "Contacted" && (
                        <button
                          type="button"
                          onClick={() => updateQuoteStatus(q, "Contacted")}
                          className="min-h-[40px] px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                        >
                          Mark Contacted
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      {/* Register / Edit Product Drawer */}
      <DrawerDialog
        open={productDrawerOpen}
        onClose={() => setProductDrawerOpen(false)}
        labelledBy={productDrawerHeadingId}
      >
        <form onSubmit={handleProductSave} className="min-h-full flex flex-col">
          <header className="sticky top-0 z-10 flex items-center justify-between px-gutter-md sm:px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface-container-low">
            <div>
              <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                Catalog Registry
              </p>
              <h1
                id={productDrawerHeadingId}
                className="font-title text-title-lg text-light-on-surface"
              >
                {editingSku ? `Edit ${editingSku}` : "Register New Product"}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setProductDrawerOpen(false)}
              aria-label="Close drawer"
              className="inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md overflow-y-auto">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-form-name"
                className="font-label text-label-md text-light-on-surface"
              >
                Product name <span aria-hidden="true">*</span>
              </label>
              <input
                id="admin-form-name"
                required
                autoFocus
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Heavy-Duty Rolling Shutter"
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-form-category"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Category <span aria-hidden="true">*</span>
                </label>
                <select
                  id="admin-form-category"
                  value={formCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setFormCategory(nextCat);
                    if (!editingSku) {
                      setFormMounting(
                        getCategoryDefaultMounting(nextCat, categories)
                      );
                    }
                  }}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                >
                  {productCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-form-lead"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Lead time <span aria-hidden="true">*</span>
                </label>
                <input
                  id="admin-form-lead"
                  required
                  type="text"
                  value={formLead}
                  onChange={(e) => setFormLead(e.target.value)}
                  placeholder="e.g. 10–14 days"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] sm:text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-form-dims"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Opening dimensions <span aria-hidden="true">*</span>
                </label>
                <input
                  id="admin-form-dims"
                  required
                  type="text"
                  value={formDimensions}
                  onChange={(e) => setFormDimensions(e.target.value)}
                  placeholder="e.g. 10ft × 9ft"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] sm:text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-form-gauge"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Steel gauge <span aria-hidden="true">*</span>
                </label>
                <select
                  id="admin-form-gauge"
                  value={formGauge}
                  onChange={(e) => setFormGauge(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                >
                  {availableGauges.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-form-finish"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Surface finish
                </label>
                <input
                  id="admin-form-finish"
                  type="text"
                  value={formFinish}
                  onChange={(e) => setFormFinish(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-form-status"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Catalog status
                </label>
                <select
                  id="admin-form-status"
                  value={formStatus}
                  onChange={(e) =>
                    setFormStatus(e.target.value as ProductStatus)
                  }
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-form-mounting"
                className="font-label text-label-md text-light-on-surface"
              >
                Mounting &amp; hardware
              </label>
              <input
                id="admin-form-mounting"
                type="text"
                value={formMounting}
                onChange={(e) => setFormMounting(e.target.value)}
                placeholder="e.g. Side guide channels & spring shaft box"
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-form-photo"
                className="font-label text-label-md text-light-on-surface"
              >
                Product photo
              </label>
              <input
                id="admin-form-photo"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="w-full text-body-sm text-light-on-surface-variant file:mr-gutter-md file:py-gutter-xs file:px-gutter-md file:rounded-sm file:border file:border-light-outline-variant file:bg-light-surface-container-low file:text-light-on-surface file:font-label file:text-label-md"
              />
              {photoUploading && (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Optimizing photo...
                </p>
              )}
              {formImagePreview && (
                <div className="mt-gutter-xs w-32 h-24 relative rounded-sm overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                  <Image
                    src={formImagePreview}
                    alt="Selected product preview"
                    fill
                    sizes="128px"
                    unoptimized={formImagePreview.startsWith("data:")}
                    className="object-cover"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-form-desc"
                className="font-label text-label-md text-light-on-surface"
              >
                Fabrication notes
              </label>
              <textarea
                id="admin-form-desc"
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Motorized or manual spring-assisted, locking bars, anchor frame..."
                className="w-full px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </div>

          <footer className="sticky bottom-0 flex items-center justify-end gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
            <button
              type="button"
              onClick={() => setProductDrawerOpen(false)}
              className="min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={photoUploading}
              className="min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg disabled:opacity-60"
            >
              Save Product
            </button>
          </footer>
        </form>
      </DrawerDialog>

      {/* Add / Edit Category Drawer */}
      <DrawerDialog
        open={categoryDrawerOpen}
        onClose={() => setCategoryDrawerOpen(false)}
        labelledBy={categoryDrawerHeadingId}
      >
        <form onSubmit={handleCategorySave} className="min-h-full flex flex-col">
          <header className="sticky top-0 z-10 flex items-center justify-between px-gutter-md sm:px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface-container-low">
            <div>
              <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                Category Manager
              </p>
              <h1
                id={categoryDrawerHeadingId}
                className="font-title text-title-lg text-light-on-surface"
              >
                {editingCategoryId ? "Edit Category" : "Add New Category"}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setCategoryDrawerOpen(false)}
              aria-label="Close category drawer"
              className="inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md overflow-y-auto">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="cat-form-name"
                className="font-label text-label-md text-light-on-surface"
              >
                Category name (singular) <span aria-hidden="true">*</span>
              </label>
              <input
                id="cat-form-name"
                required
                autoFocus
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Wall Gate, Light Vent, Compound Grill"
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="cat-form-plural"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Filter chip label (plural)
                </label>
                <input
                  id="cat-form-plural"
                  type="text"
                  value={catPlural}
                  onChange={(e) => setCatPlural(e.target.value)}
                  placeholder="e.g. Compound Grills"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="cat-form-prefix"
                  className="font-label text-label-md text-light-on-surface"
                >
                  SKU prefix (2–3 letters)
                </label>
                <input
                  id="cat-form-prefix"
                  type="text"
                  maxLength={4}
                  value={catPrefix}
                  onChange={(e) =>
                    setCatPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                  }
                  placeholder="e.g. CG"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] sm:text-mono-md uppercase focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="cat-form-mounting"
                className="font-label text-label-md text-light-on-surface"
              >
                Default mounting spec
              </label>
              <input
                id="cat-form-mounting"
                type="text"
                value={catMounting}
                onChange={(e) => setCatMounting(e.target.value)}
                placeholder="e.g. Anchor-bolted wall frame"
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="cat-form-image"
                className="font-label text-label-md text-light-on-surface"
              >
                Default fallback thumbnail
              </label>
              <select
                id="cat-form-image"
                value={catDefaultImage}
                onChange={(e) => setCatDefaultImage(e.target.value)}
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              >
                {PRESET_CATEGORY_IMAGES.map((img) => (
                  <option key={img.src} value={img.src}>
                    {img.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <footer className="sticky bottom-0 flex items-center justify-end gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
            <button
              type="button"
              onClick={() => setCategoryDrawerOpen(false)}
              className="min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              {editingCategoryId ? "Save Category" : "Create Category"}
            </button>
          </footer>
        </form>
      </DrawerDialog>

      {/* Delete Product Confirmation Modal */}
      <DrawerDialog
        open={Boolean(pendingDeleteProduct)}
        onClose={() => setPendingDeleteProduct(null)}
        labelledBy={deleteProductModalHeadingId}
        variant="modal"
      >
        {pendingDeleteProduct && (
          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start gap-gutter-md">
              <div className="w-10 h-10 rounded-sm bg-light-error-container text-light-on-error-container flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <h1
                  id={deleteProductModalHeadingId}
                  className="font-title text-title-lg text-light-on-surface"
                >
                  Remove {pendingDeleteProduct.sku}?
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Are you sure you want to remove{" "}
                  <strong>{pendingDeleteProduct.name}</strong> from the workshop
                  catalog? You can hide it as a Draft instead if you want to
                  keep its inquiry history.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                autoFocus
                onClick={() => setPendingDeleteProduct(null)}
                className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteProduct}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-error text-light-on-error hover:opacity-90 font-label text-label-lg"
              >
                Remove Product
              </button>
            </div>
          </div>
        )}
      </DrawerDialog>

      {/* Delete Category Confirmation Modal */}
      <DrawerDialog
        open={Boolean(pendingDeleteCategory)}
        onClose={() => setPendingDeleteCategory(null)}
        labelledBy={deleteCategoryModalHeadingId}
        variant="modal"
      >
        {pendingDeleteCategory && (
          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start gap-gutter-md">
              <div className="w-10 h-10 rounded-sm bg-light-error-container text-light-on-error-container flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <h1
                  id={deleteCategoryModalHeadingId}
                  className="font-title text-title-lg text-light-on-surface"
                >
                  Delete &ldquo;{pendingDeleteCategory.name}&rdquo;?
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {pendingCategoryProductCount > 0
                    ? `${pendingCategoryProductCount} ${pendingCategoryProductCount === 1
                      ? "product is"
                      : "products are"
                    } currently assigned to this category. Choose where to move them before deleting:`
                    : "No products are currently using this category. It will be removed from customer filter chips immediately."}
                </p>
              </div>
            </div>

            {pendingCategoryProductCount > 0 && (
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="reassign-category-select"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Reassign existing products to
                </label>
                <select
                  id="reassign-category-select"
                  value={reassignTargetCategory}
                  onChange={(e) => setReassignTargetCategory(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                >
                  {categories
                    .filter((c) => c.id !== pendingDeleteCategory.id)
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                autoFocus
                onClick={() => setPendingDeleteCategory(null)}
                className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteCategory}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-error text-light-on-error hover:opacity-90 font-label text-label-lg"
              >
                Delete Category
              </button>
            </div>
          </div>
        )}
      </DrawerDialog>

      {/* Always-visible Floating Success / Error Toast */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-4 right-4 sm:left-auto sm:right-6 z-50 max-w-md rounded-md border px-gutter-lg py-gutter-md shadow-xl flex items-center justify-between gap-gutter-md ${
            banner.isError
              ? "border-light-error bg-light-error-container text-light-on-error-container"
              : "border-light-secondary bg-light-secondary-container text-light-on-secondary-container"
          }`}
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            {banner.isError ? (
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
            <span className="font-body text-body-md">{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="p-gutter-xs rounded-sm hover:bg-light-surface-container-lowest shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
