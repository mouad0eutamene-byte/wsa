"use client";

import { useMemo, useState } from "react";
import {
  BAND_LABELS,
  CORNER_KIND_LABELS,
  addModuleToLayout,
  addWall,
  createEmptyLayout,
  createInstanceFromTemplate,
  defaultDepthForBand,
  ensureLayoutV2,
  getTemplate,
  layoutCabinetsLengthM,
  layoutToLegacyKitchenParams,
  maxModuleWidth,
  removeWall,
  resolveCornerJunction,
  setLayoutMaterial,
  sheetFromLayoutV2,
  templatesForDesigner,
  updateModuleDimensions,
  updateWall,
  type CabinetBand,
  type CabinetMaterial,
  type CornerKind,
  type KitchenLayout,
  type KitchenLayoutV2,
} from "@/lib/cabinet";
import type { DebitageSheet } from "@/lib/debitage";
import {
  DEFAULT_KITCHEN_PARAMS,
  mergeKitchenParams,
  type KitchenParams,
} from "@/lib/kitchen";
import { CabinetLayoutPreview } from "./CabinetLayoutPreview";
import { DebitageTable } from "./DebitageTable";

type Props = {
  orderId: string;
  initialConfig?: Partial<KitchenParams> | null;
  initialLayout?: KitchenLayout | null;
  initialDebitage?: DebitageSheet | null;
  onSaved: (patch: {
    kitchenConfig: KitchenParams;
    kitchenLayout: KitchenLayout;
    kitchenDebitage: DebitageSheet;
  }) => void;
};

type TabId = "layout" | "debitage";

const TABS: { id: TabId; label: string }[] = [
  { id: "layout", label: "Plan armoires" },
  { id: "debitage", label: "Fiche débit" },
];

const BANDS: CabinetBand[] = ["bas", "haut", "doubleur"];

function materialFromConfig(config: KitchenParams): CabinetMaterial {
  return config.system_type === "aluminium" ? "aluminum" : "mdf";
}

export function KitchenDesigner({
  orderId,
  initialConfig,
  initialLayout,
  initialDebitage,
  onSaved,
}: Props) {
  const seedParams = mergeKitchenParams(initialConfig);
  const [params, setParams] = useState<KitchenParams>(seedParams);
  const [layout, setLayout] = useState<KitchenLayoutV2>(() =>
    ensureLayoutV2(initialLayout, materialFromConfig(seedParams)),
  );
  const [selectedWallId, setSelectedWallId] = useState<string | null>(
    () => layout.walls[0]?.id ?? null,
  );
  const [band, setBand] = useState<CabinetBand>("bas");
  const [bandFilter, setBandFilter] = useState<CabinetBand | "all">("all");
  const [templateId, setTemplateId] = useState(() => {
    const list = templatesForDesigner(layout.systemMaterial, "bas");
    return list[0]?.id ?? "mdf-base-800";
  });
  const [cornerKind, setCornerKind] = useState<CornerKind>("l");
  const [selectedCabinetId, setSelectedCabinetId] = useState<string | null>(
    null,
  );
  const [layoutError, setLayoutError] = useState("");
  const [tab, setTab] = useState<TabId>("layout");
  const [draftDims, setDraftDims] = useState({
    width: 0.6,
    height: 0.8,
    depth: 0.6,
  });
  const [shelfCount, setShelfCount] = useState(0);

  const catalog = useMemo(
    () => templatesForDesigner(layout.systemMaterial, band),
    [layout.systemMaterial, band],
  );

  const activeTemplate = useMemo(() => {
    const t =
      catalog.find((c) => c.id === templateId) ??
      catalog[0] ??
      getTemplate(templateId);
    return t;
  }, [catalog, templateId]);

  const selectedCabinet = useMemo(
    () => layout.cabinets.find((c) => c.id === selectedCabinetId) ?? null,
    [layout.cabinets, selectedCabinetId],
  );

  const selectedWall = useMemo(
    () => layout.walls.find((w) => w.id === selectedWallId) ?? null,
    [layout.walls, selectedWallId],
  );

  const debitage = useMemo(() => {
    if (layout.cabinets.length === 0) return initialDebitage ?? null;
    return sheetFromLayoutV2(layout, orderId);
  }, [layout, orderId, initialDebitage]);

  function persist(next: KitchenLayoutV2, nextParams = params) {
    const sheet = sheetFromLayoutV2(next, orderId);
    const kitchenConfig = layoutToLegacyKitchenParams(next, {
      ...nextParams,
      system_type:
        next.systemMaterial === "aluminum" ? "aluminium" : "mdf",
      gap_space: next.gapM,
    });
    setParams(kitchenConfig);
    onSaved({
      kitchenConfig,
      kitchenLayout: next,
      kitchenDebitage: sheet,
    });
  }

  function applyLayout(next: KitchenLayoutV2) {
    setLayout(next);
    persist(next);
  }

  function handleMaterialChange(material: CabinetMaterial) {
    const next = setLayoutMaterial(layout, material);
    const list = templatesForDesigner(material, band);
    setTemplateId(list[0]?.id ?? templateId);
    if (list[0]) {
      setDraftDims({
        width: list[0].defaultDimensions.width,
        height: list[0].defaultDimensions.height,
        depth: defaultDepthForBand(material, band),
      });
    }
    applyLayout(next);
  }

  function handleBandChange(nextBand: CabinetBand) {
    setBand(nextBand);
    const list = templatesForDesigner(layout.systemMaterial, nextBand);
    const t = list[0];
    if (t) {
      setTemplateId(t.id);
      setDraftDims({
        width: t.defaultDimensions.width,
        height: t.defaultDimensions.height,
        depth: defaultDepthForBand(layout.systemMaterial, nextBand),
      });
      setShelfCount(t.availableParams.shelves.default);
    }
  }

  function handleTemplateChange(id: string) {
    setTemplateId(id);
    const t = getTemplate(id);
    if (t) {
      setDraftDims({
        width: t.defaultDimensions.width,
        height: t.defaultDimensions.height,
        depth: defaultDepthForBand(layout.systemMaterial, band),
      });
      setShelfCount(t.availableParams.shelves.default);
    }
  }

  function handleAddModule() {
    setLayoutError("");
    if (!selectedWallId || !activeTemplate) {
      setLayoutError("Sélectionnez un mur et un modèle.");
      return;
    }
    const maxW = maxModuleWidth(layout.systemMaterial);
    const width = Math.min(draftDims.width, maxW);
    if (draftDims.width > maxW) {
      setLayoutError(
        `Largeur limitée à ${maxW} m pour ${layout.systemMaterial}.`,
      );
    }

    const base = createInstanceFromTemplate(
      activeTemplate,
      layout.systemMaterial,
      {
        wallId: selectedWallId,
        band,
        dimensions: {
          width,
          height: draftDims.height,
          depth: draftDims.depth,
        },
        options: {
          shelfCount,
          handle:
            layout.systemMaterial === "mdf" ? "bar_160" : "none",
          doorStyle: "single",
          drawerCount: 0,
          frameSizeM:
            layout.systemMaterial === "aluminum"
              ? (activeTemplate.availableParams.frameSizeM?.default ?? 0.02)
              : undefined,
          cornerKind:
            activeTemplate.category === "corner" ? cornerKind : undefined,
        },
      },
    );

    const result = addModuleToLayout(layout, {
      templateId: base.templateId,
      material: base.material,
      dimensions: base.dimensions,
      options: base.options,
      wallId: selectedWallId,
      band,
      cornerKind:
        activeTemplate.category === "corner" ? cornerKind : undefined,
    });

    if (!result.ok) {
      setLayoutError(result.reason);
      return;
    }
    setSelectedCabinetId(result.added.id);
    setTab("layout");
    applyLayout(result.layout);
  }

  function handleCornerResolve(mode: "corner" | "filler") {
    setLayoutError("");
    if (!selectedWallId || layout.walls.length < 2) {
      setLayoutError("Il faut au moins 2 murs pour un angle.");
      return;
    }
    const idx = layout.walls.findIndex((w) => w.id === selectedWallId);
    if (idx <= 0) {
      setLayoutError("Sélectionnez le mur d’arrivée (après l’angle).");
      return;
    }
    const fromWallId = layout.walls[idx - 1]!.id;
    const toWallId = selectedWallId;
    const cornerTpl =
      templatesForDesigner(layout.systemMaterial, band).find(
        (t) => t.category === "corner",
      ) ?? getTemplate(
        layout.systemMaterial === "aluminum"
          ? "alu-corner-900"
          : "mdf-corner-900",
      );

    if (!cornerTpl && mode === "corner") {
      setLayoutError("Pas de modèle d’angle pour ce système.");
      return;
    }

    const draft = cornerTpl
      ? {
          templateId: cornerTpl.id,
          material: layout.systemMaterial,
          dimensions: {
            ...cornerTpl.defaultDimensions,
            depth: defaultDepthForBand(layout.systemMaterial, band),
            height: draftDims.height,
          },
          options: {
            ...createInstanceFromTemplate(cornerTpl, layout.systemMaterial)
              .options,
            cornerKind: mode === "filler" ? ("filler" as const) : cornerKind,
          },
          wallId: toWallId,
          band,
          cornerKind: mode === "filler" ? ("filler" as const) : cornerKind,
        }
      : undefined;

    const result = resolveCornerJunction(
      layout,
      fromWallId,
      toWallId,
      band,
      mode,
      draft,
    );
    if (!result.ok) {
      setLayoutError(result.reason);
      return;
    }
    setSelectedCabinetId(result.added.id);
    applyLayout(result.layout);
  }

  function handleRemoveSelected() {
    if (!selectedCabinetId) return;
    const next: KitchenLayoutV2 = {
      ...layout,
      cabinets: layout.cabinets.filter((c) => c.id !== selectedCabinetId),
    };
    setSelectedCabinetId(null);
    setLayoutError("");
    applyLayout(next);
  }

  function handleClearCabinets() {
    applyLayout({ ...layout, cabinets: [] });
    setSelectedCabinetId(null);
    setLayoutError("");
  }

  function handleResetShape(shape: "straight" | "L" | "U") {
    const next = createEmptyLayout(layout.systemMaterial, shape, layout.gapM);
    setSelectedWallId(next.walls[0]?.id ?? null);
    setSelectedCabinetId(null);
    applyLayout(next);
  }

  function editSelectedDim(key: "width" | "height" | "depth", raw: string) {
    if (!selectedCabinetId) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return;
    const maxW = maxModuleWidth(layout.systemMaterial);
    const dims =
      key === "width" ? { width: Math.min(n, maxW) } : { [key]: n };
    const result = updateModuleDimensions(layout, selectedCabinetId, dims);
    if (!result.ok) {
      setLayoutError(result.reason);
      return;
    }
    setLayoutError("");
    applyLayout(result.layout);
  }

  function editSelectedShelves(raw: string) {
    if (!selectedCabinetId) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return;
    const next: KitchenLayoutV2 = {
      ...layout,
      cabinets: layout.cabinets.map((c) =>
        c.id === selectedCabinetId
          ? { ...c, options: { ...c.options, shelfCount: n } }
          : c,
      ),
    };
    applyLayout(next);
  }

  return (
    <section className="panel kitchen-designer">
      <div className="panel__head">
        <h2>Conception cuisine</h2>
      </div>

      <div className="kitchen-designer__layout">
        <div className="form-grid kitchen-designer__form">
          <fieldset className="cabinet-layout-panel field--full">
            <legend>1. Système & murs</legend>

            <label className="field">
              <span>Matériau</span>
              <select
                value={layout.systemMaterial}
                onChange={(e) =>
                  handleMaterialChange(e.target.value as CabinetMaterial)
                }
              >
                <option value="mdf">MDF (caisson)</option>
                <option value="aluminum">Aluminium (profilé)</option>
              </select>
            </label>

            <label className="field">
              <span>Écart modules (m)</span>
              <input
                type="number"
                min={0}
                max={0.2}
                step={0.01}
                value={layout.gapM}
                onChange={(e) => {
                  const gapM = Number(e.target.value);
                  if (!Number.isFinite(gapM)) return;
                  applyLayout({ ...layout, gapM });
                }}
                dir="ltr"
              />
            </label>

            <div className="kitchen-designer__actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => handleResetShape("straight")}
              >
                Droit
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => handleResetShape("L")}
              >
                L
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => handleResetShape("U")}
              >
                U
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  const next = addWall(layout);
                  setSelectedWallId(next.walls[next.walls.length - 1]!.id);
                  applyLayout(next);
                }}
              >
                + Mur
              </button>
            </div>

            <ul className="cabinet-layout-panel__list">
              {layout.walls.map((w, i) => (
                <li key={w.id}>
                  <button
                    type="button"
                    className={`cabinet-layout-panel__item${
                      w.id === selectedWallId ? " is-selected" : ""
                    }`}
                    onClick={() => setSelectedWallId(w.id)}
                  >
                    <span>{w.label ?? `Mur ${i + 1}`}</span>
                    <span className="muted" dir="ltr">
                      {w.lengthM.toFixed(2)} m · {w.angleDeg}°
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {selectedWall && (
              <div className="cabinet-layout-panel__edit">
                <p className="cabinet-layout-panel__edit-title">
                  Éditer mur
                </p>
                <div className="cabinet-layout-panel__dims">
                  <label className="field">
                    <span>Longueur (m)</span>
                    <input
                      type="number"
                      min={0.5}
                      max={12}
                      step={0.05}
                      value={selectedWall.lengthM}
                      onChange={(e) => {
                        const lengthM = Number(e.target.value);
                        if (!Number.isFinite(lengthM) || lengthM <= 0) return;
                        applyLayout(
                          updateWall(layout, selectedWall.id, { lengthM }),
                        );
                      }}
                      dir="ltr"
                    />
                  </label>
                  <label className="field">
                    <span>Angle (°)</span>
                    <input
                      type="number"
                      min={-180}
                      max={180}
                      step={5}
                      value={selectedWall.angleDeg}
                      onChange={(e) => {
                        const angleDeg = Number(e.target.value);
                        if (!Number.isFinite(angleDeg)) return;
                        applyLayout(
                          updateWall(layout, selectedWall.id, { angleDeg }),
                        );
                      }}
                      dir="ltr"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="btn btn--ghost"
                  disabled={layout.walls.length <= 1}
                  onClick={() => {
                    const next = removeWall(layout, selectedWall.id);
                    setSelectedWallId(next.walls[0]?.id ?? null);
                    applyLayout(next);
                  }}
                >
                  Retirer mur
                </button>
              </div>
            )}
          </fieldset>

          <fieldset className="cabinet-layout-panel field--full">
            <legend>2. Bande & modules</legend>
            <p className="cabinet-layout-panel__hint muted">
              Bas / haut / doubleur sont indépendants. Doubleur = bande au-dessus
              du haut (souvent plus profonde).
            </p>

            <label className="field">
              <span>Bande active</span>
              <select
                value={band}
                onChange={(e) =>
                  handleBandChange(e.target.value as CabinetBand)
                }
              >
                {BANDS.map((b) => (
                  <option key={b} value={b}>
                    {BAND_LABELS[b]}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Filtre plan</span>
              <select
                value={bandFilter}
                onChange={(e) =>
                  setBandFilter(e.target.value as CabinetBand | "all")
                }
              >
                <option value="all">Toutes les bandes</option>
                {BANDS.map((b) => (
                  <option key={b} value={b}>
                    {BAND_LABELS[b]}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Modèle</span>
              <select
                value={activeTemplate?.id ?? ""}
                onChange={(e) => handleTemplateChange(e.target.value)}
              >
                {catalog.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.defaultDimensions.width}×
                    {t.defaultDimensions.height}×{t.defaultDimensions.depth} m
                  </option>
                ))}
              </select>
            </label>

            {activeTemplate?.category === "corner" && (
              <label className="field">
                <span>Type d’angle</span>
                <select
                  value={cornerKind}
                  onChange={(e) =>
                    setCornerKind(e.target.value as CornerKind)
                  }
                >
                  {(["l", "blind", "diagonal"] as CornerKind[]).map((k) => (
                    <option key={k} value={k}>
                      {CORNER_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="cabinet-layout-panel__dims">
              {(["width", "height", "depth"] as const).map((key) => (
                <label key={key} className="field">
                  <span>
                    {key === "width"
                      ? "Largeur"
                      : key === "height"
                        ? "Hauteur"
                        : "Profondeur"}
                  </span>
                  <input
                    type="number"
                    min={0.1}
                    max={2.5}
                    step={0.05}
                    value={draftDims[key]}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (!Number.isFinite(n)) return;
                      setDraftDims((d) => ({ ...d, [key]: n }));
                    }}
                    dir="ltr"
                  />
                </label>
              ))}
            </div>

            {layout.systemMaterial === "mdf" && (
              <label className="field">
                <span>Étagères</span>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={1}
                  value={shelfCount}
                  onChange={(e) => setShelfCount(Number(e.target.value) || 0)}
                  dir="ltr"
                />
              </label>
            )}

            <div className="kitchen-designer__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleAddModule}
              >
                Ajouter sur mur
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => handleCornerResolve("corner")}
              >
                Angle auto
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => handleCornerResolve("filler")}
              >
                Filler angle
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleRemoveSelected}
                disabled={!selectedCabinetId}
              >
                Retirer
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleClearCabinets}
                disabled={layout.cabinets.length === 0}
              >
                Vider modules
              </button>
            </div>

            {layoutError && (
              <p className="kitchen-designer__error" role="alert">
                {layoutError}
              </p>
            )}

            {layout.cabinets.length > 0 && (
              <ul className="cabinet-layout-panel__list">
                {layout.cabinets.map((c, i) => {
                  const tpl = getTemplate(c.templateId);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className={`cabinet-layout-panel__item${
                          c.id === selectedCabinetId ? " is-selected" : ""
                        }`}
                        onClick={() => {
                          setSelectedCabinetId(c.id);
                          setSelectedWallId(c.wallId);
                          setBand(c.band);
                        }}
                      >
                        <span>
                          #{i + 1} {BAND_LABELS[c.band]} ·{" "}
                          {tpl?.name ?? c.templateId}
                        </span>
                        <span className="muted" dir="ltr">
                          {c.dimensions.width.toFixed(2)}×
                          {c.dimensions.height.toFixed(2)}×
                          {c.dimensions.depth.toFixed(2)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {selectedCabinet && (
              <div className="cabinet-layout-panel__edit">
                <p className="cabinet-layout-panel__edit-title">
                  Éditer module ({BAND_LABELS[selectedCabinet.band]})
                </p>
                <div className="cabinet-layout-panel__dims">
                  {(["width", "height", "depth"] as const).map((key) => (
                    <label key={key} className="field">
                      <span>
                        {key === "width"
                          ? "Largeur"
                          : key === "height"
                            ? "Hauteur"
                            : "Profondeur"}
                      </span>
                      <input
                        type="number"
                        min={0.1}
                        max={2.5}
                        step={0.05}
                        value={selectedCabinet.dimensions[key]}
                        onChange={(e) =>
                          editSelectedDim(key, e.target.value)
                        }
                        dir="ltr"
                      />
                    </label>
                  ))}
                </div>
                {selectedCabinet.material === "mdf" && (
                  <label className="field">
                    <span>Étagères</span>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      value={selectedCabinet.options.shelfCount}
                      onChange={(e) => editSelectedShelves(e.target.value)}
                      dir="ltr"
                    />
                  </label>
                )}
              </div>
            )}
          </fieldset>
        </div>

        <div className="kitchen-designer__stage">
          <div className="kitchen-tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`kitchen-tabs__btn${tab === t.id ? " is-active" : ""}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "layout" && (
            <CabinetLayoutPreview
              layout={layout}
              selectedId={selectedCabinetId}
              selectedWallId={selectedWallId}
              bandFilter={bandFilter}
              onSelect={setSelectedCabinetId}
              onSelectWall={setSelectedWallId}
            />
          )}
          {tab === "debitage" && (
            <DebitageTable
              sheet={
                debitage ?? {
                  version: 1,
                  jobId: orderId,
                  system_type: layout.systemMaterial,
                  unit: "mm",
                  summary: {
                    panelCount: 0,
                    profileCount: 0,
                    hardwareLines: 0,
                    cabinetCount: 0,
                    length_m: layoutCabinetsLengthM(layout),
                    counterHeight_m: 0.9,
                  },
                  panels: [],
                  profiles: [],
                  hardware: [],
                }
              }
            />
          )}
        </div>
      </div>
    </section>
  );
}

export { DEFAULT_KITCHEN_PARAMS };
