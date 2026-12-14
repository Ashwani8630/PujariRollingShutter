"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Search,
  Settings,
  X,
} from "lucide-react";
import { DrawerDialog } from "./DrawerDialog";
import { useWorkshopState } from "@/lib/use-workshop-state";
import {
  buildTelHref,
  buildWhatsAppUrl,
  deriveSkuPrefix,
  Product,
  validateWorkshopPhone,
} from "@/lib/workshop-store";

export function CatalogClient() {
  const {
    products,
    categories,
    workshopPhone,
    workshopContacts,
    workshopName,
    workshopSubheading,
    workshopAddress,
    addQuoteInquiry,
  } = useWorkshopState();

  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [inspectSku, setInspectSku] = useState<string | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<{
    label: string;
    sku?: string;
  } | null>(null);
  const [banner, setBanner] = useState<{
    message: string;
    whatsAppHref?: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!banner) return;
    const ms = banner.whatsAppHref ? 8000 : banner.isError ? 7000 : 5000;
    const timer = window.setTimeout(() => {
      setBanner(null);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [banner]);

  // Controlled Quote Form state with blur-time validation feedback
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [openingDims, setOpeningDims] = useState("");
  const [siteNotes, setSiteNotes] = useState("");
  const [touched, setTouched] = useState<{ name?: boolean; phone?: boolean }>({});

  const searchInputId = useId();
  const inspectHeadingId = useId();
  const quoteHeadingId = useId();
  const nameInputId = useId();
  const phoneInputId = useId();
  const openingInputId = useId();
  const notesInputId = useId();

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status !== "Draft"),
    [products]
  );

  const featuredProduct = useMemo(() => {
    return (
      publishedProducts.find((p) => p.sku === "GW-104") ||
      publishedProducts[0] ||
      products[0]
    );
  }, [publishedProducts, products]);

  const filterOptions = useMemo(
    () => [
      { label: "All Products", value: "All" },
      ...categories.map((c) => ({ label: c.pluralLabel, value: c.name })),
    ],
    [categories]
  );

  const resolvedCategory = useMemo(() => {
    if (activeCategory === "All") return "All";
    return categories.some((c) => c.name === activeCategory)
      ? activeCategory
      : "All";
  }, [activeCategory, categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedProducts.filter((p) => {
      const matchCategory =
        resolvedCategory === "All" || p.category === resolvedCategory;
      const matchQuery =
        !q ||
        [p.name, p.sku, p.category, p.finish, p.dimensions, p.gauge]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return matchCategory && matchQuery;
    });
  }, [publishedProducts, resolvedCategory, searchQuery]);

  const inspectedProduct: Product | null = useMemo(() => {
    if (!inspectSku) return null;
    return products.find((p) => p.sku === inspectSku) || null;
  }, [products, inspectSku]);

  const nameInvalid = Boolean(touched.name && !customerName.trim());
  const customerPhoneCheck = validateWorkshopPhone(customerPhone);
  const phoneInvalid = Boolean(touched.phone && !customerPhoneCheck.valid);

  function resetFilters() {
    setSearchQuery("");
    setActiveCategory("All");
  }

  function openQuote(label: string, sku?: string) {
    setTouched({});
    setQuoteTarget({ label, sku });
  }

  function handleQuoteSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTouched({ name: true, phone: true });
    if (!customerName.trim() || !customerPhoneCheck.valid) {
      return;
    }

    const productLabel = quoteTarget?.label || "Custom Wall Piece";
    const result = addQuoteInquiry({
      customer: customerName,
      phone: customerPhone,
      product: productLabel,
      sku: quoteTarget?.sku,
      opening: openingDims,
      notes: siteNotes,
    });

    if (!result.ok) {
      setBanner({
        message: result.error || "Unable to save inquiry right now.",
        isError: true,
      });
      return;
    }

    const waSummary = `Hello ${workshopName}, I submitted inquiry ${result.quote?.id} for ${productLabel}. Name: ${customerName.trim()}, Phone: ${customerPhone.trim()}, Opening: ${openingDims.trim() || "Need measurement"}${siteNotes.trim() ? `, Notes: ${siteNotes.trim()}` : ""}`;

    setCustomerName("");
    setCustomerPhone("");
    setOpeningDims("");
    setSiteNotes("");
    setTouched({});
    setQuoteTarget(null);

    setBanner({
      message: `Inquiry ${result.quote?.id} saved for ${productLabel}. Our workshop will contact you shortly.`,
      whatsAppHref: buildWhatsAppUrl(workshopPhone, waSummary),
    });
  }

  const generalWhatsAppHref = buildWhatsAppUrl(
    workshopPhone,
    `Hello ${workshopName}, I'd like to book or get details for a custom wall piece.`
  );

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <a href="#catalog" className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
              {deriveSkuPrefix(workshopName)}
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-light-on-surface">
                {workshopName}
              </span>
              {workshopSubheading && (
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  {workshopSubheading}
                </span>
              )}
            </div>
          </a>

          <nav
            aria-label="Primary actions"
            className="flex flex-wrap items-center gap-gutter-sm"
          >
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {workshopContacts.map((contact, idx) => (
                <a
                  key={`${contact.phone}-${idx}`}
                  href={buildTelHref(contact.phone)}
                  className={`${
                    idx > 0 ? "hidden md:inline-flex" : "hidden sm:inline-flex"
                  } items-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-sm text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 ease-state-change`}
                >
                  <Phone
                    className="w-4 h-4 text-light-primary shrink-0"
                    aria-hidden="true"
                  />
                  {contact.name && (
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {contact.name}:
                    </span>
                  )}
                  <span className="font-mono text-mono-md tabular-nums">
                    {contact.phone}
                  </span>
                </a>
              ))}
            </div>

            <a
              href={generalWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                setBanner({
                  message: `WhatsApp chat opened for "General Inquiry" (${workshopPhone}).`,
                })
              }
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-secondary-container text-light-on-secondary-container hover:opacity-90 transition-opacity duration-120 ease-state-change"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span className="font-label text-label-md">WhatsApp Shop</span>
            </a>

            <Link
              href="/admin"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 ease-state-change"
            >
              <Settings
                className="w-4 h-4 text-light-primary"
                aria-hidden="true"
              />
              <span className="font-label text-label-md">Owner Admin</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Editorial Split Feature Hero */}
      <section className="border-b border-light-outline-variant bg-light-surface-container-low">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl md:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-md">
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                Custom iron &amp; steel for architectural walls.
              </h1>
              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                Built to your wall opening—heavy-gauge security gates, rolling
                shutters, slim steel-framed windows, and weather-sealed light
                vents with transparent shop specs and lead times.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                onClick={() => openQuote("Custom Wall Piece")}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 ease-state-change"
              >
                <span className="font-label text-label-lg">Contact Us</span>
              </button>

              <a
                href="#catalog"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container transition-colors duration-120 ease-state-change"
              >
                <span className="font-label text-label-lg">Browse Catalog</span>
              </a>
            </div>

            <div className="pt-gutter-lg border-t border-light-outline-variant grid grid-cols-3 gap-gutter-md max-w-xl">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  12G – 18G
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Mild &amp; galvanized steel
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  7 – 14 Days
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Custom fabrication
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-md text-light-on-surface">
                  Powder Coat
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Bronze, matte black, raw
                </span>
              </div>
            </div>

            {workshopContacts.length > 0 && (
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wide mr-1">
                  Call Shop:
                </span>
                {workshopContacts.map((contact, idx) => (
                  <a
                    key={`hero-${contact.phone}-${idx}`}
                    href={buildTelHref(contact.phone)}
                    className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-mono text-mono-sm tabular-nums"
                  >
                    <Phone
                      className="w-3.5 h-3.5 text-light-primary shrink-0"
                      aria-hidden="true"
                    />
                    {contact.name && (
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {contact.name}:
                      </span>
                    )}
                    <span>{contact.phone}</span>
                  </a>
                ))}
              </div>
            )}

            {workshopAddress && (
              <div className="flex items-center gap-gutter-xs text-light-on-surface-variant font-body text-body-sm">
                <MapPin
                  className="w-4 h-4 text-light-primary shrink-0"
                  aria-hidden="true"
                />
                <span>{workshopAddress}</span>
              </div>
            )}
          </div>

          {/* Featured Signature Piece */}
          {featuredProduct && (
            <div className="lg:col-span-5">
              <article className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
                <div className="aspect-[4/3] w-full bg-light-surface-container-low relative border-b border-light-outline-variant overflow-hidden">
                  <Image
                    src={featuredProduct.image}
                    alt={`${featuredProduct.name} in ${featuredProduct.finish} finish`}
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    priority
                    unoptimized={featuredProduct.image.startsWith("data:")}
                    className={
                      featuredProduct.contain
                        ? "object-contain p-gutter-md bg-light-surface-container-lowest"
                        : "object-cover"
                    }
                  />
                </div>
                <div className="p-gutter-lg flex items-center justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                      Featured Build · {featuredProduct.sku}
                    </span>
                    <h2 className="font-title text-title-md text-light-on-surface text-balance">
                      {featuredProduct.name}
                    </h2>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {featuredProduct.gauge} · {featuredProduct.dimensions} ·{" "}
                      {featuredProduct.finish}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectSku(featuredProduct.sku)}
                    className="shrink-0 px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md transition-colors duration-120 ease-state-change"
                  >
                    Inspect Specs
                  </button>
                </div>
              </article>
            </div>
          )}
        </div>
      </section>

      {/* Main Product Catalog */}
      <main
        id="catalog"
        className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-xl md:py-section flex flex-col gap-gutter-xl"
      >
        {/* Filter & Search Bar */}
        <search className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div
            className="flex flex-wrap items-center gap-gutter-sm"
            role="group"
            aria-label="Filter by product category"
          >
            {filterOptions.map((opt) => {
              const isSelected = resolvedCategory === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveCategory(opt.value)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border font-label text-label-md transition-colors duration-120 ease-state-change ${
                    isSelected
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-gutter-md">
            <div className="relative flex items-center w-full md:w-72">
              <label htmlFor={searchInputId} className="visually-hidden">
                Search catalog
              </label>
              <Search
                className="w-4 h-4 text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Search SKU, finish, dimensions..."
                className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <span className="shrink-0 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {filteredProducts.length === 1
                ? "1 item"
                : `${filteredProducts.length} items`}
            </span>
          </div>
        </search>

        {/* Product Grid */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {filteredProducts.map((p) => (
              <article
                key={p.sku}
                className="h-full flex flex-col rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden hover:border-light-primary transition-colors duration-120 ease-state-change"
              >
                <button
                  type="button"
                  onClick={() => setInspectSku(p.sku)}
                  aria-label={`Inspect ${p.name} (${p.sku}) specifications`}
                  className="aspect-[4/3] w-full relative bg-light-surface-container-low border-b border-light-outline-variant overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-light-primary"
                >
                  <Image
                    src={p.image}
                    alt={p.name}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    unoptimized={p.image.startsWith("data:")}
                    className={
                      p.contain
                        ? "object-contain p-gutter-md bg-light-surface-container-lowest"
                        : "object-cover"
                    }
                  />
                </button>
                <div className="flex-1 p-gutter-lg flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-sm">
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                          {p.category} · {p.sku}
                        </p>
                        <h3 className="font-title text-title-md text-light-on-surface">
                          {p.name}
                        </h3>
                      </div>
                    </header>
                    <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                      {p.gauge} · {p.dimensions} · {p.finish}
                    </p>
                  </div>
                  <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() => setInspectSku(p.sku)}
                      className="px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                    >
                      Inspect Specs
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuote(`${p.name} (${p.sku})`, p.sku)}
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                    >
                      Contact Us
                    </button>
                  </footer>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <Package
              className="w-9 h-9 text-light-on-surface-variant"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-lg text-light-on-surface">
                No products match this filter
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Clear your search or select another category to view wall
                pieces.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
            >
              Clear Filters
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-light-outline-variant bg-light-surface-container-low">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-title-md text-light-on-surface">
              {workshopName}
            </span>
            <span className="inline-flex items-center gap-1 font-body text-body-sm text-light-on-surface-variant">
              <MapPin className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
              <span>{workshopAddress}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-md">
              {workshopContacts.map((contact, idx) => (
                <a
                  key={`${contact.phone}-${idx}`}
                  href={buildTelHref(contact.phone)}
                  className="inline-flex items-center gap-1 font-mono text-mono-sm text-light-on-surface hover:text-light-primary tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                  <span>
                    Call{contact.name ? ` (${contact.name})` : ""}:{" "}
                    {contact.phone}
                  </span>
                </a>
              ))}
            </div>
            <a
              href={buildWhatsAppUrl(
                workshopPhone,
                `Hello ${workshopName}, I have a Custom Wall Inquiry.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-mono-sm text-light-secondary hover:underline"
            >
              WhatsApp Workshop
            </a>
            <Link
              href="/admin"
              className="font-mono text-mono-sm text-light-on-surface-variant hover:text-light-primary hover:underline"
            >
              Owner Admin ({categories.length}{" "}
              {categories.length === 1 ? "category" : "categories"})
            </Link>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href={generalWhatsAppHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        title="Chat on WhatsApp"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-light-secondary text-light-on-secondary shadow-lg hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary transition-transform duration-120 ease-state-change flex items-center justify-center"
      >
        <svg viewBox="0 0 32 32" className="w-7 h-7 fill-current" aria-hidden="true">
          <path d="M16.004 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.256.59 4.46 1.71 6.404L3.2 28.8l6.544-1.716A12.74 12.74 0 0 0 16.004 28.8c7.07 0 12.8-5.73 12.8-12.8s-5.73-12.8-12.8-12.8zm0 23.36a10.52 10.52 0 0 1-5.36-1.468l-.384-.228-3.884 1.018 1.036-3.788-.25-.398a10.52 10.52 0 0 1-1.618-5.616c0-5.822 4.738-10.56 10.56-10.56s10.56 4.738 10.56 10.56-4.738 10.56-10.66 10.48zm5.792-7.912c-.318-.16-1.878-.926-2.168-1.032-.29-.106-.502-.16-.714.16-.212.318-.82 1.032-1.004 1.244-.186.212-.37.238-.688.08-.318-.16-1.342-.494-2.556-1.578-.946-.844-1.584-1.886-1.77-2.204-.184-.318-.02-.49.14-.648.144-.144.318-.37.476-.556.16-.184.212-.318.318-.53.106-.212.052-.396-.026-.556-.08-.16-.714-1.72-.978-2.354-.258-.62-.52-.536-.714-.546h-.608c-.212 0-.556.08-.846.396-.29.318-1.11 1.084-1.11 2.644s1.136 3.068 1.294 3.28c.16.212 2.236 3.414 5.416 4.786.756.326 1.346.522 1.806.668.758.242 1.448.208 1.994.126.608-.09 1.878-.768 2.142-1.508.264-.742.264-1.376.186-1.508-.08-.132-.29-.212-.608-.37z" />
        </svg>
      </a>

      {/* Quick-Inspect Spec Drawer */}
      <DrawerDialog
        open={Boolean(inspectedProduct)}
        onClose={() => setInspectSku(null)}
        labelledBy={inspectHeadingId}
      >
        {inspectedProduct && (
          <div className="min-h-full flex flex-col">
            <header className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface-container-low">
              <div>
                <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                  {inspectedProduct.category} · {inspectedProduct.sku}
                </p>
                <h1
                  id={inspectHeadingId}
                  className="font-title text-title-lg text-light-on-surface"
                >
                  {inspectedProduct.name}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setInspectSku(null)}
                aria-label="Close spec drawer"
                className="inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </header>

            <div className="flex-1 p-gutter-lg flex flex-col gap-gutter-lg overflow-y-auto">
              <div className="aspect-[4/3] w-full relative rounded-md border border-light-outline-variant bg-light-surface-container-low overflow-hidden">
                <Image
                  src={inspectedProduct.image}
                  alt={inspectedProduct.name}
                  fill
                  sizes="(max-width: 640px) 100vw, 460px"
                  unoptimized={inspectedProduct.image.startsWith("data:")}
                  className={
                    inspectedProduct.contain
                      ? "object-contain p-gutter-md bg-light-surface-container-lowest"
                      : "object-cover"
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-gutter-md">
                <span className="font-mono text-mono-sm bg-light-secondary-container text-light-on-secondary-container px-gutter-sm py-gutter-xs rounded-sm">
                  {inspectedProduct.leadTime} lead time
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  Custom wall sizing available
                </span>
              </div>

              <p className="font-body text-body-md text-light-on-surface-variant">
                {inspectedProduct.description}
              </p>

              <dl className="grid grid-cols-2 gap-gutter-md p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">
                    Standard Opening
                  </dt>
                  <dd className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {inspectedProduct.dimensions}
                  </dd>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">
                    Steel Gauge
                  </dt>
                  <dd className="font-mono text-mono-md text-light-on-surface">
                    {inspectedProduct.gauge}
                  </dd>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">
                    Surface Finish
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {inspectedProduct.finish}
                  </dd>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">
                    Mounting
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {inspectedProduct.mounting}
                  </dd>
                </div>
              </dl>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
              <a
                href={buildWhatsAppUrl(
                  workshopPhone,
                  `Hello ${workshopName}, I'd like details for ${inspectedProduct.name} (${inspectedProduct.sku}).`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-lg"
              >
                <MessageCircle
                  className="w-4 h-4 text-light-secondary"
                  aria-hidden="true"
                />
                WhatsApp Shop
              </a>
              <button
                type="button"
                onClick={() => {
                  const p = inspectedProduct;
                  setInspectSku(null);
                  openQuote(`${p.name} (${p.sku})`, p.sku);
                }}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
              >
                Contact Us
              </button>
            </footer>
          </div>
        )}
      </DrawerDialog>

      {/* Customer Product Booking / Inquiry Drawer */}
      <DrawerDialog
        open={Boolean(quoteTarget)}
        onClose={() => setQuoteTarget(null)}
        labelledBy={quoteHeadingId}
      >
        <form
          onSubmit={handleQuoteSubmit}
          noValidate
          className="min-h-full flex flex-col"
        >
          <header className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface-container-low">
            <div>
              <p className="font-mono text-mono-sm text-light-on-surface-variant uppercase">
                Workshop Inquiry
              </p>
              <h1
                id={quoteHeadingId}
                className="font-title text-title-lg text-light-on-surface"
              >
                Contact Us
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setQuoteTarget(null)}
              aria-label="Close contact drawer"
              className="inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 p-gutter-lg flex flex-col gap-gutter-md overflow-y-auto">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="quote-product-readonly"
                className="font-label text-label-md text-light-on-surface"
              >
                Product / Wall Piece
              </label>
              <input
                id="quote-product-readonly"
                name="product"
                type="text"
                readOnly
                value={quoteTarget?.label || ""}
                className="w-full px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor={nameInputId}
                className="font-label text-label-md text-light-on-surface"
              >
                Your name <span aria-hidden="true">*</span>
              </label>
              <input
                id={nameInputId}
                name="customerName"
                type="text"
                required
                autoFocus
                autoComplete="name"
                enterKeyHint="next"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                aria-invalid={nameInvalid}
                aria-describedby={nameInvalid ? `${nameInputId}-err` : undefined}
                placeholder="e.g. Rajesh Kulkarni"
                className="w-full px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
              {nameInvalid && (
                <p
                  id={`${nameInputId}-err`}
                  className="font-body text-body-sm text-light-error"
                >
                  Please enter your name so the workshop can address you.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor={phoneInputId}
                className="font-label text-label-md text-light-on-surface"
              >
                Phone or WhatsApp number <span aria-hidden="true">*</span>
              </label>
              <input
                id={phoneInputId}
                name="phone"
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                enterKeyHint="next"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, phone: true }))}
                aria-invalid={phoneInvalid}
                aria-describedby={
                  phoneInvalid ? `${phoneInputId}-err` : undefined
                }
                placeholder="+91 98220 00000"
                className="w-full px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
              {phoneInvalid && (
                <p
                  id={`${phoneInputId}-err`}
                  className="font-body text-body-sm text-light-error"
                >
                  {customerPhoneCheck.error ||
                    "Enter a valid phone or WhatsApp number (at least 10 digits)."}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor={openingInputId}
                className="font-label text-label-md text-light-on-surface"
              >
                Wall opening dimensions (W × H)
              </label>
              <input
                id={openingInputId}
                name="opening"
                type="text"
                enterKeyHint="next"
                value={openingDims}
                onChange={(e) => setOpeningDims(e.target.value)}
                placeholder="e.g. 7ft 6in × 6ft 8in"
                className="w-full px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor={notesInputId}
                className="font-label text-label-md text-light-on-surface"
              >
                Site notes or finish preference
              </label>
              <textarea
                id={notesInputId}
                name="notes"
                rows={3}
                value={siteNotes}
                onChange={(e) => setSiteNotes(e.target.value)}
                placeholder="Tell us about wall material (brick, concrete), swing direction, or matching vents..."
                className="w-full px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </div>

          <footer className="flex items-center justify-end gap-gutter-sm px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
            <button
              type="button"
              onClick={() => setQuoteTarget(null)}
              className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              Send Message
            </button>
          </footer>
        </form>
      </DrawerDialog>

      {/* Always-visible Floating Feedback Toast */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-20 left-4 right-4 sm:left-auto sm:right-6 z-50 max-w-md rounded-md border px-gutter-lg py-gutter-md shadow-xl flex flex-wrap items-center justify-between gap-gutter-sm ${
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
          <div className="flex items-center gap-gutter-xs ml-auto">
            {banner.whatsAppHref && (
              <a
                href={banner.whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Send on WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss message"
              className="p-gutter-xs rounded-sm hover:bg-light-surface-container-lowest shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

