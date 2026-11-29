"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DimensionUnit, DevisPriceSettings, GlassCategory } from "@/lib/devis/types";

function num(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function PriceSettingsPanel() {
  const [prices, setPrices] = useState<DevisPriceSettings | null>(null);
  const [glass, setGlass] = useState<GlassCategory[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newGlass, setNewGlass] = useState({ key: "", nameAr: "", pricePerM2: 0 });

  async function load() {
    const res = await fetch("/api/devis/price-settings");
    const json = await res.json();
    if (!res.ok) {
      setError(String(json.error ?? "تعذر التحميل"));
      return;
    }
    const loaded = json.prices as DevisPriceSettings;
    let stored: DimensionUnit | null = null;
    try {
      const v = window.localStorage.getItem("devis.dimensionUnit");
      stored = v === "cm" || v === "m" ? v : null;
    } catch {
      stored = null;
    }
    setPrices({
      ...loaded,
      dimensionUnit: stored ?? loaded.dimensionUnit ?? "m",
    });
    setGlass(Array.isArray(json.glass) ? json.glass : []);
    setError("");
  }

  useEffect(() => {
    void load();
  }, []);

  async function savePrices() {
    if (!prices) return;
    setSaving(true);
    try {
      const res = await fetch("/api/devis/price-settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(prices),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(String(json.error ?? "تعذر الحفظ"));
        return;
      }
      setPrices(json.prices);
    } finally {
      setSaving(false);
    }
  }

  async function saveGlass(item: GlassCategory) {
    const res = await fetch("/api/devis/price-settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ glassCategory: item }),
    });
    if (!res.ok) return;
    await load();
  }

  async function addGlass() {
    if (!newGlass.key.trim() || !newGlass.nameAr.trim()) return;
    const res = await fetch("/api/devis/price-settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        glassCategory: {
          key: newGlass.key.trim(),
          nameAr: newGlass.nameAr.trim(),
          pricePerM2: newGlass.pricePerM2,
          sortOrder: glass.length + 1,
        },
      }),
    });
    if (!res.ok) return;
    setNewGlass({ key: "", nameAr: "", pricePerM2: 0 });
    await load();
  }

  async function removeGlass(id: string) {
    await fetch("/api/devis/price-settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deleteGlassId: id }),
    });
    await load();
  }

  if (!prices) {
    return (
      <div className="page">
        <p className="muted">{error || "جاري التحميل…"}</p>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">الديفي</p>
          <h1 className="page__title">أسعار الورشة</h1>
          <p className="muted" style={{ marginTop: "0.35rem" }}>
            لتعديل اسم الشركة والعنوان وكلمة المرور:{" "}
            <Link className="link" href="/settings">
              إعدادات المنصة
            </Link>
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={savePrices} disabled={saving}>
          {saving ? "جاري الحفظ…" : "حفظ الأسعار"}
        </button>
      </header>

      {error ? <p className="devis-form-error">{error}</p> : null}

      <section className="panel">
        <div className="panel__head">
          <h2>قاعدة القياس</h2>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          اختر وحدة إدخال الأبعاد في صفحة الديفي (الحساب والأسعار تبقى بالمتر).
        </p>
        <div className="devis-unit-toggle" role="group" aria-label="وحدة القياس">
          {(["m", "cm"] as DimensionUnit[]).map((unit) => (
            <button
              key={unit}
              type="button"
              className={`devis-unit-toggle__btn${prices.dimensionUnit === unit ? " is-active" : ""}`}
              onClick={() => {
                try {
                  window.localStorage.setItem("devis.dimensionUnit", unit);
                } catch {
                  /* ignore */
                }
                setPrices({ ...prices, dimensionUnit: unit });
              }}
            >
              {unit === "m" ? "متر (م)" : "سنتيمتر (سم)"}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>أسعار عامة</h2>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>سعر البار (دج / م.ط)</span>
            <input
              type="number"
              min={0}
              value={prices.barPrice}
              onChange={(e) => setPrices({ ...prices, barPrice: num(e.target.value) })}
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>سعر لوح الباب (دج / م²)</span>
            <input
              type="number"
              min={0}
              value={prices.panelPricePerM2}
              onChange={(e) => setPrices({ ...prices, panelPricePerM2: num(e.target.value) })}
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>سعر الستار (دج / م²)</span>
            <input
              type="number"
              min={0}
              value={prices.voletPricePerM2}
              onChange={(e) => setPrices({ ...prices, voletPricePerM2: num(e.target.value) })}
              dir="ltr"
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>أسعار المطبخ (م.ط)</h2>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>سفلي (Bottom)</span>
            <input
              type="number"
              min={0}
              value={prices.kitchenBottomPrice}
              onChange={(e) => setPrices({ ...prices, kitchenBottomPrice: num(e.target.value) })}
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>علوي (Top)</span>
            <input
              type="number"
              min={0}
              value={prices.kitchenTopPrice}
              onChange={(e) => setPrices({ ...prices, kitchenTopPrice: num(e.target.value) })}
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>دبلور (Doubleur)</span>
            <input
              type="number"
              min={0}
              value={prices.kitchenDoubleurPrice}
              onChange={(e) =>
                setPrices({ ...prices, kitchenDoubleurPrice: num(e.target.value) })
              }
              dir="ltr"
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>فئات الزجاج (دج / م²)</h2>
        </div>
        <ul className="devis-catalog__list">
          {glass.map((g) => (
            <li key={g.id}>
              <div className="devis-catalog__item" style={{ cursor: "default" }}>
                <span className="devis-catalog__item-main">
                  <span className="devis-catalog__title">{g.nameAr}</span>
                  <span className="devis-catalog__details">{g.key}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  style={{ width: 120 }}
                  value={g.pricePerM2}
                  onChange={(e) =>
                    setGlass((prev) =>
                      prev.map((item) =>
                        item.id === g.id ? { ...item, pricePerM2: num(e.target.value) } : item,
                      ),
                    )
                  }
                  onBlur={() => {
                    const current = glass.find((item) => item.id === g.id);
                    if (current) void saveGlass(current);
                  }}
                  dir="ltr"
                />
                <button
                  type="button"
                  className="btn btn--sm btn--danger"
                  onClick={() => void removeGlass(g.id)}
                >
                  حذف
                </button>
              </div>
            </li>
          ))}
        </ul>
        <div className="form-grid" style={{ marginTop: "0.85rem" }}>
          <label className="field">
            <span>مفتاح</span>
            <input
              value={newGlass.key}
              onChange={(e) => setNewGlass((p) => ({ ...p, key: e.target.value }))}
              placeholder="frosted"
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>الاسم</span>
            <input
              value={newGlass.nameAr}
              onChange={(e) => setNewGlass((p) => ({ ...p, nameAr: e.target.value }))}
              placeholder="زجاج صقيل"
            />
          </label>
          <label className="field">
            <span>السعر / م²</span>
            <input
              type="number"
              min={0}
              value={newGlass.pricePerM2 || ""}
              onChange={(e) => setNewGlass((p) => ({ ...p, pricePerM2: num(e.target.value) }))}
              dir="ltr"
            />
          </label>
        </div>
        <button type="button" className="btn btn--ghost" style={{ marginTop: "0.5rem" }} onClick={addGlass}>
          + فئة زجاج
        </button>
      </section>
    </div>
  );
}
