"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Contact,
  Factory,
  FolderKanban,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { DrawerDialog } from "./DrawerDialog";
import type {
  AdminUserRole,
  PublicAdminUser,
} from "@/lib/admin-access-types";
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
  parseLeadDays,
  Product,
  ProductStatus,
  QuoteInquiry,
  QuoteStatus,
  slugifyCategory,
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
  initialUsers = [],
}: {
  currentUser?: CurrentAdminUserInfo;
  initialUsers?: PublicAdminUser[];
}) {
  const router = useRouter();
  const {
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
  } = useWorkshopState();

  const [adminFilter, setAdminFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [banner, setBanner] = useState<{
    message: string;
    isError?: boolean;
  } | null>(null);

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

  // Users, Roles & 2FA Security Management (Email-only Admin/Owner Auth)
  const [users, setUsers] = useState<PublicAdminUser[]>(initialUsers);
  const [activeUser, setActiveUser] = useState<CurrentAdminUserInfo | undefined>(
    currentUser
  );
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<AdminUserRole>("user");
  const [creatingUser, setCreatingUser] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Backup recovery code regeneration
  const [regenTotpInput, setRegenTotpInput] = useState("");
  const [regenLoading, setRegenLoading] = useState(false);
  const [regeneratedCodes, setRegeneratedCodes] = useState<string[] | null>(null);

  // Edit User / Change Admin Email Drawer
  const [editingUser, setEditingUser] = useState<PublicAdminUser | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserEmail, setEditUserEmail] = useState("");
  const [editUserRole, setEditUserRole] = useState<AdminUserRole>("admin");
  const [savingUserEdit, setSavingUserEdit] = useState(false);

  const phoneFieldId = useId();
  const newUserNameId = useId();
  const newUserRoleId = useId();
  const newUserEmailId = useId();
  const regenTotpId = useId();
  const searchFieldId = useId();
  const tableCaptionId = useId();
  const productDrawerHeadingId = useId();
  const categoryDrawerHeadingId = useId();
  const editUserDrawerHeadingId = useId();
  const deleteProductModalHeadingId = useId();
  const deleteCategoryModalHeadingId = useId();

  const phoneInput = phoneDraft ?? workshopPhone;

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

  async function handleCreateUser(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newUserName.trim()) {
      setBanner({ message: "Enter a name for the new user.", isError: true });
      return;
    }
    if (!newUserEmail.trim() || !newUserEmail.includes("@")) {
      setBanner({
        message: "Enter a valid email address for the new user.",
        isError: true,
      });
      return;
    }

    setCreatingUser(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          role: newUserRole,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        users?: PublicAdminUser[];
        user?: PublicAdminUser;
      };
      if (!res.ok || !data.ok) {
        setBanner({
          message: data.error || "Could not create user.",
          isError: true,
        });
        return;
      }
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
      setNewUserName("");
      setNewUserEmail("");
      setNewUserRole("user");
      setBanner({
        message: `Created user "${data.user?.name}" (${data.user?.role.toUpperCase()}).`,
      });
    } catch {
      setBanner({
        message: "Network error while creating user.",
        isError: true,
      });
    } finally {
      setCreatingUser(false);
    }
  }

  function openEditUserDrawer(user: PublicAdminUser) {
    setEditingUser(user);
    setEditUserName(user.name);
    setEditUserEmail(user.email || "");
    setEditUserRole(user.role);
  }

  async function handleSaveUserEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingUser) return;

    setSavingUserEdit(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingUser.id,
          name: editUserName.trim(),
          email: editUserEmail.trim(),
          role: editUserRole,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        user?: PublicAdminUser;
        users?: PublicAdminUser[];
      };
      if (!res.ok || !data.ok) {
        setBanner({
          message: data.error || "Failed to update user details.",
          isError: true,
        });
        return;
      }
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
      if (data.user && activeUser && data.user.id === activeUser.id) {
        setActiveUser({
          id: data.user.id,
          name: data.user.name,
          role: data.user.role,
          email: data.user.email,
          twoFactorEnabled: data.user.twoFactorEnabled,
        });
      }
      setEditingUser(null);
      setBanner({
        message: `Updated "${data.user?.name}" (${data.user?.email}).`,
      });
    } catch {
      setBanner({
        message: "Network error while updating user.",
        isError: true,
      });
    } finally {
      setSavingUserEdit(false);
    }
  }

  async function handleRoleChange(user: PublicAdminUser, nextRole: AdminUserRole) {
    if (nextRole === user.role) return;
    setUpdatingUserId(user.id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, role: nextRole }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        users?: PublicAdminUser[];
      };
      if (!res.ok || !data.ok) {
        setBanner({
          message: data.error || "Could not change user role.",
          isError: true,
        });
        return;
      }
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
      setBanner({
        message: `Updated "${user.name}" role to ${nextRole.toUpperCase()}.`,
      });
    } catch {
      setBanner({
        message: "Network error while changing user role.",
        isError: true,
      });
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleDeleteUser(user: PublicAdminUser) {
    setUpdatingUserId(user.id);
    try {
      const res = await fetch(
        `/api/admin/users?id=${encodeURIComponent(user.id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        users?: PublicAdminUser[];
      };
      if (!res.ok || !data.ok) {
        setBanner({
          message: data.error || "Could not remove user.",
          isError: true,
        });
        return;
      }
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
      setBanner({ message: `Removed user "${user.name}".` });
    } catch {
      setBanner({
        message: "Network error while removing user.",
        isError: true,
      });
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleRegenerateRecoveryCodes(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    const clean = regenTotpInput.replace(/\D/g, "");
    if (clean.length !== 6) {
      setBanner({
        message: "Enter your current 6-digit Authenticator app code.",
        isError: true,
      });
      return;
    }

    setRegenLoading(true);
    try {
      const res = await fetch("/api/admin/2fa/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ totpCode: clean }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        recoveryCodes?: string[];
      };
      if (!res.ok || !data.ok || !data.recoveryCodes) {
        setBanner({
          message: data.error || "Could not regenerate backup codes.",
          isError: true,
        });
        return;
      }
      setRegenTotpInput("");
      setRegeneratedCodes(data.recoveryCodes);
      setBanner({
        message: "Generated fresh 2FA backup recovery codes. Previous backup codes are now invalid.",
      });
    } catch {
      setBanner({
        message: "Network error while regenerating backup codes.",
        isError: true,
      });
    } finally {
      setRegenLoading(false);
    }
  }

  function handlePhoneSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phoneInput.replace(/\D/g, "").length < 7) {
      setBanner({
        message: "Please enter a valid workshop phone number (min 7 digits).",
        isError: true,
      });
      return;
    }
    const res = updateWorkshopPhone(phoneInput);
    if (!res.ok) {
      setBanner({
        message: res.error || "Could not update number.",
        isError: true,
      });
      return;
    }
    setPhoneDraft(null);
    setBanner({
      message: `Workshop mobile number updated to ${phoneInput.trim()}.`,
    });
  }

  const pendingCategoryProductCount = pendingDeleteCategory
    ? products.filter((p) => p.category === pendingDeleteCategory.name).length
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Top Admin Bar */}
      <header className="md:sticky md:top-0 z-30 border-b border-light-outline-variant bg-light-surface">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-sm md:py-gutter-md flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm md:gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-9 h-9 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
              PR
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm">
                <h1 className="font-headline text-title-md text-light-on-surface truncate">
                  Pujari Rolling Shutter
                </h1>
                <span className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-variant text-light-on-surface-variant font-mono text-mono-sm shrink-0">
                  {activeUser?.role ? activeUser.role.toUpperCase() : "ADMIN"} · 2FA
                </span>
                {activeUser && (
                  <span className="font-mono text-mono-sm text-light-secondary truncate max-w-[180px] sm:max-w-none">
                    {activeUser.name} · {activeUser.email}
                  </span>
                )}
              </div>
              <span className="hidden sm:block font-mono text-mono-sm text-light-on-surface-variant">
                Catalog Registry · Category Manager · Users &amp; Roles ·
                Inquiry Queue
              </span>
            </div>
          </div>

          <nav
            aria-label="Admin actions"
            className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm"
          >
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 ease-state-change"
            >
              <Store
                className="w-4 h-4 text-light-primary shrink-0"
                aria-hidden="true"
              />
              <span className="font-label text-label-md">
                <span className="sm:hidden">Catalog</span>
                <span className="hidden sm:inline">View Customer Catalog</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={openNewProductDrawer}
              className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change"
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
              className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container transition-colors duration-120 ease-state-change disabled:opacity-60"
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
            { href: "#access", label: "Users & Roles" },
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
        {/* Feedback Banner */}
        {banner && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-md border px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md ${banner.isError
                ? "border-light-error bg-light-error-container text-light-on-error-container"
                : "border-light-secondary bg-light-secondary-container text-light-on-secondary-container"
              }`}
          >
            <div className="flex items-center gap-gutter-sm">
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
              className="p-gutter-xs rounded-sm hover:bg-light-surface-container-lowest"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Workshop Mobile & WhatsApp Number Settings */}
        <section
          aria-labelledby="workshop-contact-heading"
          className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
        >
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h2
                id="workshop-contact-heading"
                className="font-title text-title-md text-light-on-surface"
              >
                Workshop Mobile &amp; WhatsApp Number
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Synced live to the customer site header, footer, and WhatsApp
                Shop button.
              </p>
            </div>
          </div>

          <form
            onSubmit={handlePhoneSave}
            className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm w-full md:w-auto"
          >
            <label htmlFor={phoneFieldId} className="visually-hidden">
              Workshop mobile number
            </label>
            <input
              id={phoneFieldId}
              type="tel"
              inputMode="tel"
              required
              value={phoneInput}
              onChange={(e) => setPhoneDraft(e.target.value)}
              placeholder="+91 8851610439"
              className="w-full sm:w-56 min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] sm:text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
            />
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:opacity-90 font-label text-label-lg transition-opacity duration-120 ease-state-change"
            >
              Update Number
            </button>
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

        {/* Users, Roles & 2FA Security Management */}
        <section
          id="access"
          aria-labelledby="authorized-access-heading"
          className="scroll-mt-16 rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden"
        >
          <div className="p-gutter-md sm:p-gutter-lg border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className="w-10 h-10 rounded-sm bg-light-surface-variant text-light-on-surface-variant flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="authorized-access-heading"
                  className="font-title text-title-lg text-light-on-surface"
                >
                  Users, Roles &amp; 2FA Email Access
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Email-only sign-in protected by Two-Factor Authentication.
                  Admin and Owner accounts have equal full dashboard access.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-secondary-container text-light-on-secondary-container font-mono text-mono-sm shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              2FA Enforced
            </span>
          </div>

          <div className="p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
            {/* 2FA Backup Recovery Codes Card */}
            <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
                <div className="flex items-start gap-gutter-sm">
                  <ShieldCheck
                    className="w-5 h-5 text-light-secondary shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Two-Factor Authentication (Authenticator App) Active
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Need fresh single-use backup codes? Confirm your current
                      6-digit Authenticator code below to regenerate them.
                    </span>
                  </div>
                </div>

                <form
                  onSubmit={handleRegenerateRecoveryCodes}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-xs shrink-0"
                >
                  <label htmlFor={regenTotpId} className="visually-hidden">
                    Current 6-digit Authenticator code
                  </label>
                  <input
                    id={regenTotpId}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={regenTotpInput}
                    onChange={(e) =>
                      setRegenTotpInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="2FA Code (6 digits)"
                    className="w-full sm:w-40 min-h-[40px] px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-[16px] sm:text-mono-md text-center focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                  <button
                    type="submit"
                    disabled={regenLoading}
                    className="min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md disabled:opacity-60"
                  >
                    {regenLoading ? "Generating..." : "New Backup Codes"}
                  </button>
                </form>
              </div>

              {regeneratedCodes && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant">
                  {regeneratedCodes.map((c) => (
                    <code
                      key={c}
                      className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-center font-mono text-mono-md text-light-on-surface"
                    >
                      {c}
                    </code>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleCreateUser}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md"
            >
              <div className="flex items-center gap-gutter-xs">
                <UserPlus
                  className="w-4 h-4 text-light-primary"
                  aria-hidden="true"
                />
                <span className="font-label text-label-lg text-light-on-surface">
                  Create New User
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-gutter-sm items-end">
                <div className="lg:col-span-4 flex flex-col gap-gutter-xs">
                  <label
                    htmlFor={newUserNameId}
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Full Name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={newUserNameId}
                    type="text"
                    required
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="e.g. Rajesh Pujari"
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                </div>

                <div className="lg:col-span-4 flex flex-col gap-gutter-xs">
                  <label
                    htmlFor={newUserEmailId}
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Email Address <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={newUserEmailId}
                    type="email"
                    inputMode="email"
                    required
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    placeholder="user@pujariworks.in"
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                </div>

                <div className="lg:col-span-2 flex flex-col gap-gutter-xs">
                  <label
                    htmlFor={newUserRoleId}
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Role
                  </label>
                  <select
                    id={newUserRoleId}
                    value={newUserRole}
                    onChange={(e) =>
                      setNewUserRole(e.target.value as AdminUserRole)
                    }
                    className="w-full min-h-[44px] px-gutter-sm py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  >
                    <option value="user">User (Standard)</option>
                    <option value="admin">Admin</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-2">
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-1 px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg disabled:opacity-60"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    {creatingUser ? "Creating..." : "Create User"}
                  </button>
                </div>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                New Admin/Owner users sign in via Email OTP and must pair
                their own 2FA Authenticator App on first login.
              </p>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
              {users.map((u) => {
                const isSelf = activeUser?.id === u.id;
                const privilegedCount = users.filter(
                  (x) => x.role === "owner" || x.role === "admin"
                ).length;
                const isOnlyPrivileged =
                  (u.role === "owner" || u.role === "admin") &&
                  privilegedCount <= 1;

                return (
                  <article
                    key={u.id}
                    className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md flex flex-col justify-between gap-gutter-md"
                  >
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col min-w-0 gap-1">
                        <div className="flex flex-wrap items-center gap-gutter-xs">
                          <h3 className="font-title text-title-md text-light-on-surface">
                            {u.name}
                          </h3>
                          <span
                            className={`px-gutter-sm py-0.5 rounded-sm font-mono text-mono-sm uppercase ${
                              u.role === "owner"
                                ? "bg-light-primary text-light-on-primary"
                                : u.role === "admin"
                                ? "bg-light-secondary-container text-light-on-secondary-container"
                                : "bg-light-surface-container text-light-on-surface-variant"
                            }`}
                          >
                            {u.role}
                          </span>
                          {(u.role === "owner" || u.role === "admin") && (
                            <span
                              className={`px-gutter-xs py-0.5 rounded-sm font-mono text-mono-sm ${
                                u.twoFactorEnabled
                                  ? "bg-light-secondary-container text-light-on-secondary-container"
                                  : "bg-light-surface-variant text-light-on-surface-variant"
                              }`}
                            >
                              {u.twoFactorEnabled ? "2FA Active" : "2FA Pending"}
                            </span>
                          )}
                          {isSelf && (
                            <span className="px-gutter-xs py-0.5 rounded-sm bg-light-surface-variant text-light-on-surface-variant font-mono text-mono-sm">
                              You
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-gutter-xs font-mono text-mono-sm text-light-on-surface-variant break-all">
                          <Mail
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{u.email}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-xs">
                      <label className="inline-flex items-center gap-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Role:
                        </span>
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          disabled={
                            updatingUserId === u.id ||
                            isOnlyPrivileged ||
                            isSelf
                          }
                          onChange={(e) =>
                            void handleRoleChange(
                              u,
                              e.target.value as AdminUserRole
                            )
                          }
                          className="min-h-[38px] px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md disabled:opacity-60"
                        >
                          <option value="user">User</option>
                          <option value="admin">Admin</option>
                          <option value="owner">Owner</option>
                        </select>
                      </label>

                      <div className="flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => openEditUserDrawer(u)}
                          className="min-h-[38px] inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          Edit Email / Info
                        </button>
                        <button
                          type="button"
                          disabled={
                            updatingUserId === u.id ||
                            isSelf ||
                            isOnlyPrivileged
                          }
                          onClick={() => void handleDeleteUser(u)}
                          aria-label={`Delete user ${u.name}`}
                          className="min-h-[38px] inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container font-label text-label-md disabled:opacity-45"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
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

      {/* Edit User / Change Admin Email Drawer */}
      <DrawerDialog
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        labelledBy={editUserDrawerHeadingId}
      >
        {editingUser && (
          <form onSubmit={handleSaveUserEdit} className="min-h-full flex flex-col">
            <header className="sticky top-0 z-10 flex items-center justify-between px-gutter-md sm:px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface-container-low">
              <div>
                <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                  User &amp; Role Settings
                </p>
                <h1
                  id={editUserDrawerHeadingId}
                  className="font-title text-title-lg text-light-on-surface"
                >
                  Edit {editingUser.name}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close user drawer"
                className="inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </header>

            <div className="flex-1 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md overflow-y-auto">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-user-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Full name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="edit-user-name"
                  required
                  autoFocus
                  type="text"
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-user-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Email address (used for Email OTP sign-in){" "}
                  <span aria-hidden="true">*</span>
                </label>
                <input
                  id="edit-user-email"
                  required
                  type="email"
                  inputMode="email"
                  value={editUserEmail}
                  onChange={(e) => setEditUserEmail(e.target.value)}
                  placeholder="newadmin@pujariworks.in"
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-user-role"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Account role
                </label>
                <select
                  id="edit-user-role"
                  value={editUserRole}
                  disabled={
                    ((editingUser.role === "owner" ||
                      editingUser.role === "admin") &&
                      users.filter(
                        (x) => x.role === "owner" || x.role === "admin"
                      ).length <= 1) ||
                    editingUser.id === activeUser?.id
                  }
                  onChange={(e) =>
                    setEditUserRole(e.target.value as AdminUserRole)
                  }
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-[16px] sm:text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary disabled:opacity-60"
                >
                  <option value="user">User (Standard — No Admin Access)</option>
                  <option value="admin">Admin (Full Access)</option>
                  <option value="owner">Owner (Full Access)</option>
                </select>
              </div>
            </div>

            <footer className="sticky bottom-0 flex items-center justify-end gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUserEdit}
                className="min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg disabled:opacity-60"
              >
                {savingUserEdit ? "Saving..." : "Save Changes"}
              </button>
            </footer>
          </form>
        )}
      </DrawerDialog>
    </div>
  );
}
