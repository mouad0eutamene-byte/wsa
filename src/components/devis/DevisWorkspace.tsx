"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { useCompany } from "@/context/CompanyContext";
import { formatDA, todayISO, formatDate } from "@/lib/format";
import { PRODUCTS, productByKey, type CatalogProduct } from "@/lib/devis/catalog";
import {
  calcKitchenLine,
  calcOpeningLine,
  calcVoletLine,
  formatLength,
  formatSize,
  inputFromMeters,
  metersFromInput,
  unitLabelAr,
  unitStep,
  validateKitchenInput,
  validateOpeningInput,
} from "@/lib/devis/calculations";
import type {
  DimensionUnit,
  DevisPriceSettings,
  GlassCategory,
  Quote,
  QuoteLine,
  QuoteStatus,
} from "@/lib/devis/types";
import { OpeningDrawing } from "./OpeningDrawing";

type DraftLine = Omit<QuoteLine, "id" | "quoteId">;

type FormState = {
  editingIndex: number | null;
  productKey: string;
  description: string;
  widthM: number;
  heightM: number;
  quantity: number;
  barsAlongWidth: number;
  barsAlongHeight: number;
  glassCategoryId: string;
  bottomM: number;
  topM: number;
  doubleurM: number;
};

const STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: "مسودة",
  sent: "مرسل",
  approved: "مقبول",
  rejected: "مرفوض",
};

function num(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function blankForm(product?: CatalogProduct, glassId = ""): FormState {
  return {
    editingIndex: null,
    productKey: product?.key ?? PRODUCTS[0].key,
    description: product?.nameAr ?? PRODUCTS[0].nameAr,
    widthM: 0,
    heightM: 0,
    quantity: 1,
    barsAlongWidth: product?.defaultBarsWidth ?? 3,
    barsAlongHeight: product?.defaultBarsHeight ?? 4,
    glassCategoryId: glassId,
    bottomM: 0,
    topM: 0,
    doubleurM: 0,
  };
}

function drawingVariant(productKey: string): "simple" | "sliding" | "door" | "veranda" {
  if (productKey === "window_sliding") return "sliding";
  if (productKey.startsWith("door")) return "door";
  if (productKey === "veranda") return "veranda";
  return "simple";
}

function displayText(value: string | undefined | null): string {
  const v = (value ?? "").trim();
  if (!v) return "—";
  return v;
}

const DIMENSION_UNIT_KEY = "devis.dimensionUnit";

function readStoredUnit(): DimensionUnit | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(DIMENSION_UNIT_KEY);
    return v === "cm" || v === "m" ? v : null;
  } catch {
    return null;
  }
}

function writeStoredUnit(unit: DimensionUnit) {
  try {
    window.localStorage.setItem(DIMENSION_UNIT_KEY, unit);
  } catch {
    /* ignore */
  }
}

export function DevisWorkspace({ quoteId }: { quoteId?: string }) {
  const router = useRouter();
  const { orders, updateOrder } = useApp();
  const { company } = useCompany();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [prices, setPrices] = useState<DevisPriceSettings | null>(null);
  const [glass, setGlass] = useState<GlassCategory[]>([]);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [quote, setQuote] = useState({
    id: "",
    quoteNumber: "",
    linkedOrderId: "",
    clientName: "",
    phone: "",
    address: "",
    status: "draft" as QuoteStatus,
    notes: "",
    discount: 0,
  });
  const [form, setForm] = useState<FormState>(blankForm());
  const [dimUnit, setDimUnit] = useState<DimensionUnit>(() => readStoredUnit() ?? "m");

  const product = productByKey(form.productKey) ?? PRODUCTS[0];
  const selectedGlass = glass.find((g) => g.id === form.glassCategoryId) ?? glass[0];
  const dimLabel = unitLabelAr(dimUnit);
  const dimStep = unitStep(dimUnit);

  const subtotal = useMemo(() => lines.reduce((sum, line) => sum + line.lineTotal, 0), [lines]);
  const total = Math.max(0, subtotal - quote.discount);

  function displayLen(meters: number): number | "" {
    if (!(meters > 0)) return "";
    return Number(inputFromMeters(meters, dimUnit).toFixed(dimUnit === "cm" ? 1 : 3));
  }

  async function setDimensionUnit(unit: DimensionUnit) {
    if (dimUnit === unit) return;
    setDimUnit(unit);
    writeStoredUnit(unit);
    if (!prices) return;
    const next = { ...prices, dimensionUnit: unit };
    setPrices(next);
    try {
      const res = await fetch("/api/devis/price-settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      });
      const json = await res.json();
      if (!res.ok) return;
      if (json.prices) {
        setPrices({
          ...(json.prices as DevisPriceSettings),
          dimensionUnit: unit,
        });
      }
    } catch {
      /* keep local preference */
    }
  }

  const live = useMemo(() => {
    if (!prices) return null;
    if (product.usesKitchen) {
      return {
        kind: "kitchen" as const,
        ...calcKitchenLine({
          bottomM: form.bottomM,
          topM: form.topM,
          doubleurM: form.doubleurM,
          bottomPrice: prices.kitchenBottomPrice,
          topPrice: prices.kitchenTopPrice,
          doubleurPrice: prices.kitchenDoubleurPrice,
        }),
      };
    }
    if (product.usesVolet) {
      if (!(form.widthM > 0) || !(form.heightM > 0)) return null;
      return {
        kind: "volet" as const,
        ...calcVoletLine({
          widthM: form.widthM,
          heightM: form.heightM,
          quantity: form.quantity || 1,
          pricePerM2: prices.voletPricePerM2,
        }),
      };
    }
    if (!(form.widthM > 0) || !(form.heightM > 0)) return null;
    const fillPrice = product.usesPanel
      ? prices.panelPricePerM2
      : (selectedGlass?.pricePerM2 ?? 0);
    return {
      kind: "opening" as const,
      fillLabel: product.usesPanel ? "لوح ألمنيوم" : (selectedGlass?.nameAr ?? "زجاج"),
      ...calcOpeningLine({
        widthM: form.widthM,
        heightM: form.heightM,
        quantity: form.quantity || 1,
        barsAlongWidth: form.barsAlongWidth,
        barsAlongHeight: form.barsAlongHeight,
        barPrice: prices.barPrice,
        fillPricePerM2: fillPrice,
      }),
    };
  }, [prices, product, form, selectedGlass]);

  function markDirty() {
    setDirty(true);
  }

  async function loadMeta() {
    const [qRes, pRes] = await Promise.all([
      fetch("/api/devis/quotes"),
      fetch("/api/devis/price-settings"),
    ]);
    const [quotesJson, priceJson] = await Promise.all([qRes.json(), pRes.json()]);
    const errors = [quotesJson, priceJson]
      .filter((p) => p && typeof p === "object" && "error" in p)
      .map((p) => String((p as { error: unknown }).error));
    setLoadError(errors[0] ?? "");
    setQuotes(Array.isArray(quotesJson) ? quotesJson : []);
    if (priceJson?.prices) {
      const loaded = priceJson.prices as DevisPriceSettings;
      const stored = readStoredUnit();
      const unit = stored ?? loaded.dimensionUnit ?? "m";
      setDimUnit(unit);
      setPrices({
        ...loaded,
        dimensionUnit: unit,
      });
    }
    const glassList = Array.isArray(priceJson?.glass) ? (priceJson.glass as GlassCategory[]) : [];
    setGlass(glassList);
    setForm((prev) => ({
      ...prev,
      glassCategoryId: prev.glassCategoryId || glassList[0]?.id || "",
    }));
  }

  useEffect(() => {
    void loadMeta();
  }, []);

  useEffect(() => {
    if (!quoteId) return;
    void (async () => {
      const res = await fetch(`/api/devis/quotes/${quoteId}`);
      const q: Quote | null = await res.json();
      if (!q) return;
      setQuote({
        id: q.id,
        quoteNumber: q.quoteNumber,
        linkedOrderId: q.linkedOrderId ?? "",
        clientName: q.clientName,
        phone: q.phone,
        address: q.address,
        status: q.status,
        notes: q.notes,
        discount: q.discount,
      });
      setLines(q.lines.map((line) => ({ ...line, breakdown: line.breakdown ?? {} })));
      setDirty(false);
    })();
  }, [quoteId]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function selectProduct(next: CatalogProduct) {
    setForm((prev) => ({
      ...prev,
      productKey: next.key,
      description:
        prev.editingIndex != null && prev.description.trim() ? prev.description : next.nameAr,
      barsAlongWidth: next.defaultBarsWidth || prev.barsAlongWidth,
      barsAlongHeight: next.defaultBarsHeight || prev.barsAlongHeight,
    }));
    setFormError("");
    markDirty();
  }

  function patchForm(patch: Partial<FormState>) {
    setForm((prev) => ({ ...prev, ...patch }));
    setFormError("");
    markDirty();
  }

  function patchLength(
    field: "widthM" | "heightM" | "bottomM" | "topM" | "doubleurM",
    raw: string,
  ) {
    patchForm({ [field]: metersFromInput(num(raw), dimUnit) });
  }

  function clearItem() {
    setForm(blankForm(product, form.glassCategoryId || glass[0]?.id || ""));
    setFormError("");
  }

  function commitLine() {
    if (!prices) return;

    if (product.usesKitchen) {
      const err = validateKitchenInput(form);
      if (err) {
        setFormError(err);
        return;
      }
      const calc = calcKitchenLine({
        bottomM: form.bottomM,
        topM: form.topM,
        doubleurM: form.doubleurM,
        bottomPrice: prices.kitchenBottomPrice,
        topPrice: prices.kitchenTopPrice,
        doubleurPrice: prices.kitchenDoubleurPrice,
      });
      const nextLine: DraftLine = {
        position: 0,
        lineKind: "kitchen",
        description: form.description.trim() || product.nameAr,
        quantity: 1,
        unitPrice: calc.lineTotal,
        lineTotal: calc.lineTotal,
        breakdown: {
          productKey: product.key,
          productKind: product.kind,
          bottomM: form.bottomM,
          topM: form.topM,
          doubleurM: form.doubleurM,
          bottomTotal: calc.bottomTotal,
          topTotal: calc.topTotal,
          doubleurTotal: calc.doubleurTotal,
          bottomPrice: prices.kitchenBottomPrice,
          topPrice: prices.kitchenTopPrice,
          doubleurPrice: prices.kitchenDoubleurPrice,
        },
      };
      pushOrUpdate(nextLine);
      return;
    }

    const err = validateOpeningInput(form);
    if (err) {
      setFormError(err);
      return;
    }

    if (product.usesVolet) {
      const calc = calcVoletLine({
        widthM: form.widthM,
        heightM: form.heightM,
        quantity: form.quantity || 1,
        pricePerM2: prices.voletPricePerM2,
      });
      const nextLine: DraftLine = {
        position: 0,
        lineKind: "volet",
        description: form.description.trim() || product.nameAr,
        quantity: form.quantity || 1,
        unitPrice: calc.unitTotal,
        lineTotal: calc.lineTotal,
        widthM: form.widthM,
        heightM: form.heightM,
        breakdown: {
          productKey: product.key,
          productKind: product.kind,
          widthM: form.widthM,
          heightM: form.heightM,
          areaM2: calc.areaM2,
          fill: calc.unitTotal,
          fillKind: "volet",
          fillLabel: "ستار",
          voletPricePerM2: prices.voletPricePerM2,
        },
      };
      pushOrUpdate(nextLine);
      return;
    }

    const fillPrice = product.usesPanel
      ? prices.panelPricePerM2
      : (selectedGlass?.pricePerM2 ?? 0);
    const calc = calcOpeningLine({
      widthM: form.widthM,
      heightM: form.heightM,
      quantity: form.quantity || 1,
      barsAlongWidth: form.barsAlongWidth,
      barsAlongHeight: form.barsAlongHeight,
      barPrice: prices.barPrice,
      fillPricePerM2: fillPrice,
    });
    const nextLine: DraftLine = {
      position: 0,
      lineKind: "opening",
      description: form.description.trim() || product.nameAr,
      quantity: form.quantity || 1,
      unitPrice: calc.unitTotal,
      lineTotal: calc.lineTotal,
      widthM: form.widthM,
      heightM: form.heightM,
      breakdown: {
        productKey: product.key,
        productKind: product.kind,
        widthM: calc.widthM,
        heightM: calc.heightM,
        widthBars: calc.widthBars,
        heightBars: calc.heightBars,
        aluminium: calc.aluminium,
        areaM2: calc.areaM2,
        fill: calc.fill,
        fillKind: product.usesPanel ? "panel" : "glass",
        fillLabel: product.usesPanel ? "لوح ألمنيوم" : (selectedGlass?.nameAr ?? "زجاج"),
        fillPricePerM2: fillPrice,
        glassCategoryId: product.usesGlass ? selectedGlass?.id : undefined,
        barsAlongWidth: form.barsAlongWidth,
        barsAlongHeight: form.barsAlongHeight,
        barPrice: prices.barPrice,
      },
    };
    pushOrUpdate(nextLine);
  }

  function pushOrUpdate(nextLine: DraftLine) {
    setLines((prev) => {
      if (form.editingIndex != null) {
        return prev.map((line, i) =>
          i === form.editingIndex ? { ...nextLine, position: line.position } : line,
        );
      }
      return [...prev, { ...nextLine, position: prev.length + 1 }];
    });
    setForm(blankForm(product, form.glassCategoryId || glass[0]?.id || ""));
    setFormError("");
    markDirty();
  }

  function editLine(index: number) {
    const line = lines[index];
    if (!line) return;
    const b = line.breakdown ?? {};
    const key = String(b.productKey ?? "window_simple");
    const p = productByKey(key) ?? PRODUCTS[0];
    setForm({
      editingIndex: index,
      productKey: p.key,
      description: line.description,
      widthM: line.widthM ?? Number(b.widthM ?? 0),
      heightM: line.heightM ?? Number(b.heightM ?? 0),
      quantity: line.quantity || 1,
      barsAlongWidth: Number(b.barsAlongWidth ?? p.defaultBarsWidth),
      barsAlongHeight: Number(b.barsAlongHeight ?? p.defaultBarsHeight),
      glassCategoryId: String(b.glassCategoryId ?? glass[0]?.id ?? ""),
      bottomM: Number(b.bottomM ?? 0),
      topM: Number(b.topM ?? 0),
      doubleurM: Number(b.doubleurM ?? 0),
    });
  }

  function removeLine(index: number) {
    setLines((prev) =>
      prev.filter((_, i) => i !== index).map((line, i) => ({ ...line, position: i + 1 })),
    );
    if (form.editingIndex === index) clearItem();
    markDirty();
  }

  function duplicateLine(index: number) {
    setLines((prev) => {
      const source = prev[index];
      if (!source) return prev;
      const next = [...prev];
      next.splice(index + 1, 0, { ...source, breakdown: { ...(source.breakdown ?? {}) } });
      return next.map((line, i) => ({ ...line, position: i + 1 }));
    });
    markDirty();
  }

  async function saveQuote(options?: { goToPrint?: boolean }) {
    if (lines.length === 0 && options?.goToPrint) {
      setFormError("أضف قطعة واحدةً على الأقل قبل الطباعة.");
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        ...quote,
        quoteNumber: quote.quoteNumber || `DV-${Date.now()}`,
        subtotal,
        total,
        lines: lines.map((line, i) => ({ ...line, position: i + 1 })),
      };
      const method = quote.id ? "PUT" : "POST";
      const url = quote.id ? `/api/devis/quotes/${quote.id}` : "/api/devis/quotes";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFormError(String((err as { error?: string }).error ?? "تعذر حفظ الديفي."));
        return null;
      }
      const saved: Quote = await res.json();
      setQuote((prev) => ({
        ...prev,
        id: saved.id,
        quoteNumber: saved.quoteNumber,
        linkedOrderId: saved.linkedOrderId ?? prev.linkedOrderId,
      }));
      setLines(saved.lines.map((line) => ({ ...line, breakdown: line.breakdown ?? {} })));
      setDirty(false);
      if (saved.linkedOrderId) {
        const order = orders.find((item) => item.id === saved.linkedOrderId);
        if (order) {
          updateOrder(order.id, {
            linkedQuoteIds: Array.from(new Set([...(order.linkedQuoteIds ?? []), saved.id])),
          });
        }
      }
      await loadMeta();
      if (options?.goToPrint) {
        router.push(`/devis/${saved.id}/print`);
        return saved;
      }
      if (!quoteId) router.replace(`/devis/${saved.id}`);
      return saved;
    } finally {
      setSaving(false);
    }
  }

  async function deleteCurrentQuote() {
    if (!quote.id) return;
    if (dirty && !window.confirm("هناك تعديلات غير محفوظة. هل تريد الحذف؟")) return;
    await fetch(`/api/devis/quotes/${quote.id}`, { method: "DELETE" });
    router.push("/devis");
  }

  return (
    <div className="page devis-page">
      <header className="page__header">
        <div>
          <p className="eyebrow">التسعير</p>
          <h1 className="page__title">قسم الديفي</h1>
        </div>
        <div className="page__actions">
          <Link href="/devis/settings" className="btn btn--ghost">
            أسعار الورشة
          </Link>
          <button
            className="btn btn--ghost"
            onClick={() => void saveQuote()}
            type="button"
            disabled={saving}
          >
            {saving ? "جاري الحفظ…" : "حفظ"}
          </button>
          <button
            className="btn btn--primary"
            onClick={() => void saveQuote({ goToPrint: true })}
            type="button"
            disabled={saving || lines.length === 0}
          >
            إنهاء وطباعة
          </button>
          {quote.id ? (
            <>
              <Link href={`/devis/${quote.id}/print`} className="btn btn--ghost">
                طباعة / PDF
              </Link>
              <button className="btn btn--danger" onClick={deleteCurrentQuote} type="button">
                حذف
              </button>
            </>
          ) : null}
        </div>
      </header>

      {loadError ? (
        <section className="panel" style={{ borderColor: "#b91c1c" }}>
          <p style={{ margin: 0, color: "#b91c1c" }}>تعذر التحميل: {loadError}</p>
          <p style={{ margin: "0.5rem 0 0", fontSize: "0.9rem" }}>
            شغّل <code>supabase/sql/migrate_devis_simplify.sql</code>
          </p>
        </section>
      ) : null}

      {dirty ? <p className="devis-dirty-hint">هناك تعديلات غير محفوظة.</p> : null}

      <div className="devis-layout">
        <div className="devis-layout__builder">
          <section className="panel">
            <div className="panel__head">
              <h2>بيانات الزبون</h2>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>رقم الديفي</span>
                <input
                  value={quote.quoteNumber}
                  onChange={(e) => {
                    setQuote((p) => ({ ...p, quoteNumber: e.target.value }));
                    markDirty();
                  }}
                  dir="ltr"
                />
              </label>
              <label className="field">
                <span>اسم الزبون</span>
                <input
                  value={quote.clientName}
                  onChange={(e) => {
                    setQuote((p) => ({ ...p, clientName: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label className="field">
                <span>الهاتف</span>
                <input
                  value={quote.phone}
                  onChange={(e) => {
                    setQuote((p) => ({ ...p, phone: e.target.value }));
                    markDirty();
                  }}
                  dir="ltr"
                />
              </label>
              <label className="field">
                <span>العنوان</span>
                <input
                  value={quote.address}
                  onChange={(e) => {
                    setQuote((p) => ({ ...p, address: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label className="field">
                <span>ربط بطلب موجود</span>
                <select
                  value={quote.linkedOrderId}
                  onChange={(e) => {
                    const linkedOrderId = e.target.value;
                    const order = orders.find((item) => item.id === linkedOrderId);
                    setQuote((p) => ({
                      ...p,
                      linkedOrderId,
                      clientName: p.clientName.trim() ? p.clientName : order?.clientName ?? "",
                      phone: p.phone.trim() ? p.phone : order?.phone ?? "",
                      address: p.address.trim() ? p.address : order?.address ?? "",
                    }));
                    markDirty();
                  }}
                >
                  <option value="">بدون ربط</option>
                  {orders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.clientName} - {order.invoiceNumber}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>الحالة</span>
                <select
                  value={quote.status}
                  onChange={(e) => {
                    setQuote((p) => ({ ...p, status: e.target.value as QuoteStatus }));
                    markDirty();
                  }}
                >
                  {(Object.keys(STATUS_LABEL) as QuoteStatus[]).map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABEL[status]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">
              <h2>1 — اختر القطعة</h2>
            </div>
            <ul className="devis-catalog__list">
              {PRODUCTS.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    className={`devis-catalog__item${form.productKey === item.key ? " is-selected" : ""}`}
                    onClick={() => selectProduct(item)}
                  >
                    <span className="devis-catalog__item-main">
                      <span className="devis-catalog__title">{item.nameAr}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <div className="panel__head">
              <h2>2 — التفاصيل والحساب</h2>
              <div className="page__actions">
                <div className="devis-unit-toggle" role="group" aria-label="وحدة القياس">
                  {(["m", "cm"] as DimensionUnit[]).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      className={`devis-unit-toggle__btn${dimUnit === unit ? " is-active" : ""}`}
                      onClick={() => void setDimensionUnit(unit)}
                    >
                      {unit === "m" ? "م" : "سم"}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn--sm btn--ghost" onClick={clearItem}>
                  تفريغ القطعة
                </button>
              </div>
            </div>

            <div className="form-grid">
              <label className="field field--full">
                <span>الوصف للزبون</span>
                <input
                  value={form.description}
                  onChange={(e) => patchForm({ description: e.target.value })}
                />
              </label>

              {product.usesKitchen ? (
                <>
                  <label className="field">
                    <span>
                      سفلي ({dimLabel}) — {prices ? formatDA(prices.kitchenBottomPrice) : "—"}/م
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={dimStep}
                      value={displayLen(form.bottomM)}
                      onChange={(e) => patchLength("bottomM", e.target.value)}
                      dir="ltr"
                    />
                  </label>
                  <label className="field">
                    <span>
                      علوي ({dimLabel}) — {prices ? formatDA(prices.kitchenTopPrice) : "—"}/م
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={dimStep}
                      value={displayLen(form.topM)}
                      onChange={(e) => patchLength("topM", e.target.value)}
                      dir="ltr"
                    />
                  </label>
                  <label className="field">
                    <span>
                      دبلور ({dimLabel}) — {prices ? formatDA(prices.kitchenDoubleurPrice) : "—"}/م
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={dimStep}
                      value={displayLen(form.doubleurM)}
                      onChange={(e) => patchLength("doubleurM", e.target.value)}
                      dir="ltr"
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="field">
                    <span>العرض ({dimLabel})</span>
                    <input
                      type="number"
                      min={0}
                      step={dimStep}
                      value={displayLen(form.widthM)}
                      onChange={(e) => patchLength("widthM", e.target.value)}
                      dir="ltr"
                    />
                  </label>
                  <label className="field">
                    <span>الارتفاع ({dimLabel})</span>
                    <input
                      type="number"
                      min={0}
                      step={dimStep}
                      value={displayLen(form.heightM)}
                      onChange={(e) => patchLength("heightM", e.target.value)}
                      dir="ltr"
                    />
                  </label>
                  <label className="field">
                    <span>الكمية</span>
                    <input
                      type="number"
                      min={1}
                      value={form.quantity || ""}
                      onChange={(e) => patchForm({ quantity: Math.max(1, num(e.target.value)) })}
                      dir="ltr"
                    />
                  </label>
                </>
              )}
            </div>

            {!product.usesKitchen && !product.usesVolet && (
              <div className="devis-vars">
                <p className="devis-vars__title">قضبان وملء</p>
                <div className="form-grid">
                  <label className="field">
                    <span>عدد قضبان العرض (أفقية)</span>
                    <input
                      type="number"
                      min={1}
                      value={form.barsAlongWidth || ""}
                      onChange={(e) =>
                        patchForm({ barsAlongWidth: Math.max(1, num(e.target.value)) })
                      }
                      dir="ltr"
                    />
                  </label>
                  <label className="field">
                    <span>عدد قضبان الارتفاع (عمودية)</span>
                    <input
                      type="number"
                      min={1}
                      value={form.barsAlongHeight || ""}
                      onChange={(e) =>
                        patchForm({ barsAlongHeight: Math.max(1, num(e.target.value)) })
                      }
                      dir="ltr"
                    />
                  </label>
                  {product.usesGlass && (
                    <label className="field field--full">
                      <span>فئة الزجاج</span>
                      <select
                        value={form.glassCategoryId}
                        onChange={(e) => patchForm({ glassCategoryId: e.target.value })}
                      >
                        {glass.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.nameAr} — {formatDA(g.pricePerM2)}/م²
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {product.usesPanel && prices && (
                    <p className="muted" style={{ gridColumn: "1 / -1", margin: 0 }}>
                      لوح ألمنيوم: {formatDA(prices.panelPricePerM2)}/م² · بار:{" "}
                      {formatDA(prices.barPrice)}/م.ط
                    </p>
                  )}
                </div>
              </div>
            )}

            {product.usesVolet && prices && (
              <p className="muted" style={{ marginTop: "0.75rem" }}>
                سعر الستار: {formatDA(prices.voletPricePerM2)}/م²
              </p>
            )}

            {live && live.kind === "opening" && (
              <div className="devis-calc-with-draw">
                <OpeningDrawing
                  widthM={form.widthM}
                  heightM={form.heightM}
                  barsAlongWidth={form.barsAlongWidth}
                  barsAlongHeight={form.barsAlongHeight}
                  variant={drawingVariant(product.key)}
                />
                <div className="devis-calc">
                  <div className="devis-calc__row">
                    <span>
                      قضبان العرض = {formatLength(form.widthM, dimUnit)} × {form.barsAlongWidth} ×{" "}
                      {formatDA(prices?.barPrice ?? 0)}
                    </span>
                    <strong className="font-mono">{formatDA(live.widthBars)}</strong>
                  </div>
                  <div className="devis-calc__row">
                    <span>
                      قضبان الارتفاع = {formatLength(form.heightM, dimUnit)} ×{" "}
                      {form.barsAlongHeight} × {formatDA(prices?.barPrice ?? 0)}
                    </span>
                    <strong className="font-mono">{formatDA(live.heightBars)}</strong>
                  </div>
                  <div className="devis-calc__row">
                    <span>
                      {live.fillLabel} = {live.areaM2.toFixed(3)} م² ×{" "}
                      {formatDA(live.fillPricePerM2)}
                    </span>
                    <strong className="font-mono">{formatDA(live.fill)}</strong>
                  </div>
                  <div className="devis-calc__row devis-calc__row--total">
                    <span>الإجمالي {form.quantity > 1 ? `× ${form.quantity}` : ""}</span>
                    <strong className="font-mono">{formatDA(live.lineTotal)}</strong>
                  </div>
                </div>
              </div>
            )}

            {live && live.kind === "kitchen" && (
              <div className="devis-calc">
                <div className="devis-calc__row">
                  <span>سفلي</span>
                  <strong className="font-mono">{formatDA(live.bottomTotal)}</strong>
                </div>
                <div className="devis-calc__row">
                  <span>علوي</span>
                  <strong className="font-mono">{formatDA(live.topTotal)}</strong>
                </div>
                <div className="devis-calc__row">
                  <span>دبلور</span>
                  <strong className="font-mono">{formatDA(live.doubleurTotal)}</strong>
                </div>
                <div className="devis-calc__row devis-calc__row--total">
                  <span>الإجمالي</span>
                  <strong className="font-mono">{formatDA(live.lineTotal)}</strong>
                </div>
              </div>
            )}

            {live && live.kind === "volet" && (
              <div className="devis-calc">
                <div className="devis-calc__row">
                  <span>
                    المساحة = {formatSize(form.widthM, form.heightM, dimUnit)} ={" "}
                    {live.areaM2.toFixed(3)} م²
                  </span>
                  <strong className="font-mono">{formatDA(live.unitTotal)}</strong>
                </div>
                <div className="devis-calc__row devis-calc__row--total">
                  <span>الإجمالي {form.quantity > 1 ? `× ${form.quantity}` : ""}</span>
                  <strong className="font-mono">{formatDA(live.lineTotal)}</strong>
                </div>
              </div>
            )}

            {formError ? <p className="devis-form-error">{formError}</p> : null}

            <div className="page__actions" style={{ marginTop: "0.85rem" }}>
              <button type="button" className="btn btn--primary" onClick={commitLine}>
                {form.editingIndex != null ? "تحديث السطر" : "إضافة إلى الديفي"}
              </button>
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">
              <h2>قائمة القطع</h2>
              <label className="field" style={{ maxWidth: 140, margin: 0 }}>
                <span>تخفيض</span>
                <input
                  type="number"
                  min={0}
                  value={quote.discount || ""}
                  onChange={(e) => {
                    setQuote((p) => ({ ...p, discount: num(e.target.value) }));
                    markDirty();
                  }}
                  dir="ltr"
                />
              </label>
            </div>
            {lines.length === 0 ? (
              <p className="muted">اختر قطعة وأدخل المقاسات لإضافتها.</p>
            ) : (
              <ul className="devis-line-list">
                {lines.map((line, i) => (
                  <li key={i} className={form.editingIndex === i ? "is-editing" : ""}>
                    <div>
                      <strong>{line.description}</strong>
                      {line.widthM && line.heightM ? (
                        <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.85rem" }}>
                          {formatSize(line.widthM, line.heightM, dimUnit)}
                        </p>
                      ) : null}
                    </div>
                    <div className="devis-line-list__actions">
                      <span className="font-mono">{formatDA(line.lineTotal)}</span>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        onClick={() => editLine(i)}
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        onClick={() => duplicateLine(i)}
                      >
                        تكرار
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--danger"
                        onClick={() => removeLine(i)}
                      >
                        حذف
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="devis-totals-inline">
              <span>المجموع الفرعي</span>
              <strong className="font-mono">{formatDA(subtotal)}</strong>
              <span>الإجمالي</span>
              <strong className="font-mono">{formatDA(total)}</strong>
            </div>
          </section>
        </div>

        <aside className="devis-layout__paper">
          <article className="devis-paper">
            <header className="devis-paper__header">
              <div>
                <p className="devis-paper__brand">{company.acronym}</p>
                <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                  {company.name}
                </p>
                {company.address ? (
                  <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.78rem" }}>
                    {company.address}
                  </p>
                ) : null}
              </div>
              <div className="devis-paper__meta">
                <p className="devis-paper__label">Devis</p>
                <p className="font-mono">{displayText(quote.quoteNumber)}</p>
                <p>{formatDate(todayISO())}</p>
              </div>
            </header>

            <section className="devis-paper__client">
              <p className="devis-paper__label">الزبون</p>
              <p className="devis-paper__client-name">{displayText(quote.clientName)}</p>
              {quote.address.trim() ? <p>{quote.address}</p> : null}
              {quote.phone.trim() ? (
                <p>
                  هاتف <span dir="ltr">{quote.phone}</span>
                </p>
              ) : null}
            </section>

            <table className="devis-paper__table">
              <thead>
                <tr>
                  <th>البيان</th>
                  <th>التفاصيل</th>
                  <th>المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="muted">
                      أضف قطعاً لترى العرض هنا.
                    </td>
                  </tr>
                ) : (
                  lines.map((line, i) => {
                    const b = line.breakdown ?? {};
                    const key = String(b.productKey ?? "");
                    const showDraw =
                      line.lineKind === "opening" && line.widthM && line.heightM;
                    return (
                      <tr key={i}>
                        <td>
                          <strong>{line.description}</strong>
                          {line.widthM && line.heightM ? (
                            <div className="muted" style={{ fontSize: "0.8rem" }}>
                              {formatSize(line.widthM, line.heightM, dimUnit)}
                            </div>
                          ) : null}
                          {showDraw ? (
                            <OpeningDrawing
                              widthM={line.widthM!}
                              heightM={line.heightM!}
                              barsAlongWidth={Number(b.barsAlongWidth ?? 2)}
                              barsAlongHeight={Number(b.barsAlongHeight ?? 2)}
                              variant={drawingVariant(key)}
                            />
                          ) : null}
                        </td>
                        <td className="muted" style={{ fontSize: "0.82rem" }}>
                          {line.lineKind === "kitchen" ? (
                            <>
                              <div>
                                سفلي {formatLength(Number(b.bottomM ?? 0), dimUnit)} ·{" "}
                                {formatDA(Number(b.bottomTotal ?? 0))}
                              </div>
                              <div>
                                علوي {formatLength(Number(b.topM ?? 0), dimUnit)} ·{" "}
                                {formatDA(Number(b.topTotal ?? 0))}
                              </div>
                              <div>
                                دبلور {formatLength(Number(b.doubleurM ?? 0), dimUnit)} ·{" "}
                                {formatDA(Number(b.doubleurTotal ?? 0))}
                              </div>
                            </>
                          ) : line.lineKind === "volet" ? (
                            <div>
                              {Number(b.areaM2 ?? 0).toFixed(3)} م² ×{" "}
                              {formatDA(Number(b.voletPricePerM2 ?? 0))}
                            </div>
                          ) : (
                            <>
                              <div>ألمنيوم {formatDA(Number(b.aluminium ?? 0))}</div>
                              <div>
                                {String(b.fillLabel ?? "ملء")} {formatDA(Number(b.fill ?? 0))}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="font-mono">{formatDA(line.lineTotal)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            <section className="devis-paper__totals">
              <div>
                <span>المجموع الفرعي</span>
                <strong className="font-mono">{formatDA(subtotal)}</strong>
              </div>
              {quote.discount > 0 && (
                <div>
                  <span>تخفيض</span>
                  <strong className="font-mono">{formatDA(quote.discount)}</strong>
                </div>
              )}
              <div className="devis-paper__grand">
                <span>الإجمالي</span>
                <strong className="font-mono">{formatDA(total)}</strong>
              </div>
            </section>
          </article>

          <label className="field" style={{ marginTop: "0.85rem" }}>
            <span>ملاحظات</span>
            <textarea
              rows={3}
              value={quote.notes}
              onChange={(e) => {
                setQuote((p) => ({ ...p, notes: e.target.value }));
                markDirty();
              }}
            />
          </label>
        </aside>
      </div>

      <section className="panel">
        <div className="panel__head">
          <h2>كل الديفي</h2>
          <Link href="/devis" className="btn btn--sm btn--ghost">
            ديفي جديد
          </Link>
        </div>
        <ul className="devis-quote-index">
          {quotes.map((q) => (
            <li key={q.id}>
              <Link href={`/devis/${q.id}`} className="link-strong">
                {q.quoteNumber} — {q.clientName}
              </Link>
              <span className="muted">
                {STATUS_LABEL[q.status]} · {formatDA(q.total)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
