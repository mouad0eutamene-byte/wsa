/** Build débitage from CabinetInstance[] using cutting rules. */

import type {
  DebitageHardware,
  DebitagePanel,
  DebitageProfile,
  DebitageSheet,
} from "@/lib/debitage";

import { getTemplate } from "./catalog";
import { ensureLayoutV2 } from "./layout";
import type { CuttingLine } from "./rules";
import { runCuttingRule } from "./rules";
import type {
  CabinetBand,
  CabinetInstance,
  CabinetMaterial,
  CuttingRuleKey,
  KitchenLayout,
  KitchenLayoutV2,
} from "./types";
import { BAND_LABELS } from "./types";

export type CabinetCuttingResult = {
  cabinetId: string;
  ruleKey: CuttingRuleKey;
  material: CabinetMaterial;
  wallId?: string;
  band?: CabinetBand;
  lines: CuttingLine[];
};

export type LayoutCuttingResult = {
  version: 1;
  unit: "mm";
  cabinets: CabinetCuttingResult[];
  panels: DebitagePanel[];
  profiles: DebitageProfile[];
  hardware: DebitageHardware[];
};

function resolveRuleKey(instance: CabinetInstance): CuttingRuleKey {
  const template = getTemplate(instance.templateId);
  if (template) {
    if (
      instance.options.cornerKind === "blind" &&
      instance.material === "mdf"
    ) {
      return "mdf.corner.blind";
    }
    if (
      instance.options.cornerKind === "diagonal" &&
      instance.material === "mdf"
    ) {
      return "mdf.corner.diagonal";
    }
    return template.cuttingRulesRef;
  }
  return instance.material === "aluminum"
    ? "aluminum.frame.panel"
    : "mdf.box.standard";
}

function stripMeta(
  line: CuttingLine,
): DebitagePanel | DebitageProfile | DebitageHardware {
  if (line.kind === "panel") {
    const {
      kind: _k,
      partKey: _p,
      formulaId: _f,
      sourceCabinetId: _s,
      excel: _e,
      ...panel
    } = line;
    return panel;
  }
  if (line.kind === "profile") {
    const {
      kind: _k,
      partKey: _p,
      formulaId: _f,
      sourceCabinetId: _s,
      excel: _e,
      ...profile
    } = line;
    return profile;
  }
  const {
    kind: _k,
    partKey: _p,
    formulaId: _f,
    sourceCabinetId: _s,
    excel: _e,
    ...hw
  } = line;
  return hw;
}

function bandPrefix(instance: CabinetInstance): string {
  const band = instance.band ? BAND_LABELS[instance.band] : "";
  return band ? `[${band}] ` : "";
}

/** Per-cabinet cutting lines (rich). */
export function buildCabinetCutting(
  instance: CabinetInstance,
  index = 1,
): CabinetCuttingResult {
  const ruleKey = resolveRuleKey(instance);
  const raw = runCuttingRule(ruleKey, instance, { index });
  const prefix = bandPrefix(instance);
  const lines = raw.map((line) => ({
    ...line,
    name: `${prefix}${line.name}`,
  }));
  return {
    cabinetId: instance.id,
    ruleKey,
    material: instance.material,
    wallId: instance.wallId || undefined,
    band: instance.band,
    lines,
  };
}

/** Aggregate layout → flat débitage lists + per-cabinet detail. */
export function buildLayoutCutting(
  cabinets: CabinetInstance[],
): LayoutCuttingResult {
  const sorted = [...cabinets].sort((a, b) => {
    const bandOrder = { bas: 0, haut: 1, doubleur: 2 };
    const ba = bandOrder[a.band] ?? 0;
    const bb = bandOrder[b.band] ?? 0;
    if (ba !== bb) return ba - bb;
    if (a.wallId !== b.wallId) return a.wallId.localeCompare(b.wallId);
    return a.offsetAlongWallM - b.offsetAlongWallM;
  });

  const results = sorted.map((c, i) => buildCabinetCutting(c, i + 1));
  const panels: DebitagePanel[] = [];
  const profiles: DebitageProfile[] = [];
  const hardware: DebitageHardware[] = [];

  for (const r of results) {
    for (const line of r.lines) {
      const row = stripMeta(line);
      if (line.kind === "panel") panels.push(row as DebitagePanel);
      else if (line.kind === "profile") profiles.push(row as DebitageProfile);
      else hardware.push(row as DebitageHardware);
    }
  }

  return {
    version: 1,
    unit: "mm",
    cabinets: results,
    panels,
    profiles,
    hardware,
  };
}

export function buildLayoutCuttingFromKitchen(
  layout: KitchenLayout,
): LayoutCuttingResult {
  const v2 = ensureLayoutV2(layout);
  return buildLayoutCutting(v2.cabinets);
}

/** Wire format used by DebitageTable / worker / CSV. */
export function toDebitageSheet(
  layout: LayoutCuttingResult,
  meta: {
    jobId: string;
    system_type: string;
    length_m: number;
    counterHeight_m: number;
  },
): DebitageSheet {
  return {
    version: 1,
    jobId: meta.jobId,
    system_type: meta.system_type,
    unit: "mm",
    summary: {
      panelCount: layout.panels.length,
      profileCount: layout.profiles.length,
      hardwareLines: layout.hardware.length,
      cabinetCount: layout.cabinets.length,
      length_m: meta.length_m,
      counterHeight_m: meta.counterHeight_m,
    },
    panels: layout.panels,
    profiles: layout.profiles,
    hardware: layout.hardware,
  };
}

export function sheetFromLayoutV2(
  layout: KitchenLayoutV2,
  orderId: string,
): DebitageSheet {
  const cutting = buildLayoutCutting(layout.cabinets);
  const bas = layout.cabinets.filter((c) => c.band === "bas");
  const length_m = bas.reduce((s, c) => s + c.dimensions.width, 0);
  const counterHeight_m =
    bas[0]?.dimensions.height ??
    layout.cabinets[0]?.dimensions.height ??
    0.9;
  return toDebitageSheet(cutting, {
    jobId: orderId,
    system_type: layout.systemMaterial === "aluminum" ? "aluminium" : "mdf",
    length_m,
    counterHeight_m,
  });
}

/** Compact débitage blob (legacy CabinetDebitageSpec shape). */
export function cuttingToSpec(
  result: CabinetCuttingResult | LayoutCuttingResult,
): {
  panels: DebitagePanel[];
  profiles: DebitageProfile[];
  hardware: DebitageHardware[];
} {
  if (
    "cabinets" in result &&
    Array.isArray(result.cabinets) &&
    "panels" in result
  ) {
    return {
      panels: result.panels,
      profiles: result.profiles,
      hardware: result.hardware,
    };
  }
  const single = result as CabinetCuttingResult;
  const panels: DebitagePanel[] = [];
  const profiles: DebitageProfile[] = [];
  const hardware: DebitageHardware[] = [];
  for (const line of single.lines) {
    const row = stripMeta(line);
    if (line.kind === "panel") panels.push(row as DebitagePanel);
    else if (line.kind === "profile") profiles.push(row as DebitageProfile);
    else hardware.push(row as DebitageHardware);
  }
  return { panels, profiles, hardware };
}
