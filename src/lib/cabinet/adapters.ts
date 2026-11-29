/**
 * Bridges new cabinet models ↔ legacy kitchen params / cabinet-layout shapes.
 */

import type { KitchenParams } from "@/lib/kitchen";
import { mergeKitchenParams } from "@/lib/kitchen";

import { getTemplate } from "./catalog";
import {
  buildCabinetCutting,
  cuttingToSpec,
} from "./debitage-build";
import { ensureLayoutV2, migrateLayoutToV2 } from "./layout";
import type {
  CabinetInstance,
  CabinetMaterial,
  CabinetOptions,
  CabinetPose,
  CabinetTemplate,
  DimensionsM,
  KitchenLayout,
  KitchenLayoutV2,
} from "./types";
import { createInstanceFromTemplate, defaultOptionsFromTemplate } from "./types";
import { createDefaultWalls } from "./walls";

/** Legacy layout types (cabinet-layout.ts) — kept structural for mapping. */
export type LegacyMaterial = "mdf" | "aluminium";

export type LegacyCabinetDebitageSpec = {
  panels: import("@/lib/debitage").DebitagePanel[];
  profiles: import("@/lib/debitage").DebitageProfile[];
  hardware: import("@/lib/debitage").DebitageHardware[];
};

export type LegacyCabinetTemplate = {
  id: string;
  label: string;
  material: LegacyMaterial;
  width: number;
  height: number;
  depth: number;
  type: number;
  isCorner: boolean;
  debitage: LegacyCabinetDebitageSpec;
};

export type LegacyCabinetInstance = {
  id: string;
  templateId: string;
  label: string;
  material: LegacyMaterial;
  width: number;
  height: number;
  depth: number;
  type: number;
  isCorner: boolean;
  yaw: number;
  position: [number, number, number];
  debitage: LegacyCabinetDebitageSpec;
};

export type LegacyPlacementDraft = {
  templateId: string;
  label: string;
  material: LegacyMaterial;
  width: number;
  height: number;
  depth: number;
  type: number;
  isCorner: boolean;
  debitage: LegacyCabinetDebitageSpec;
};

export function toCanonicalMaterial(
  m: LegacyMaterial | CabinetMaterial,
): CabinetMaterial {
  return m === "aluminium" ? "aluminum" : m;
}

export function toLegacyMaterial(m: CabinetMaterial): LegacyMaterial {
  return m === "aluminum" ? "aluminium" : "mdf";
}

export function poseFromYaw(
  position: [number, number, number],
  yaw: number,
): CabinetPose {
  return { position: [...position], rotation: [0, yaw, 0] };
}

export function yawFromPose(pose: CabinetPose): number {
  return pose.rotation[1] ?? 0;
}

function optionsFromLegacyFlags(opts?: {
  framesize?: number;
  addShelf?: boolean;
  material?: CabinetMaterial;
}): CabinetOptions {
  const material = opts?.material ?? "mdf";
  return {
    shelfCount: opts?.addShelf ? 1 : 0,
    handle: material === "mdf" ? "bar_160" : "none",
    doorStyle: "single",
    drawerCount: 0,
    frameSizeM: opts?.framesize,
  };
}

/** New template → legacy catalog row (for KitchenDesigner legacy path). */
export function templateToLegacy(
  template: CabinetTemplate,
  material?: CabinetMaterial,
): LegacyCabinetTemplate {
  const mat =
    material && template.supportedMaterials.includes(material)
      ? material
      : template.supportedMaterials[0]!;
  const draft = createInstanceFromTemplate(template, mat, {
    wallId: "legacy",
    band: template.defaultBand,
    offsetAlongWallM: 0,
  });
  const fake: CabinetInstance = {
    id: `tpl-${template.id}`,
    ...draft,
  };
  const spec = cuttingToSpec(buildCabinetCutting(fake, 1));
  return {
    id: template.id,
    label: template.name,
    material: toLegacyMaterial(mat),
    width: template.defaultDimensions.width,
    height: template.defaultDimensions.height,
    depth: template.defaultDimensions.depth,
    type: template.geometryRef.hipTypeIndex ?? 0,
    isCorner: template.category === "corner",
    debitage: spec,
  };
}

export function legacyTemplatesFromCatalog(): LegacyCabinetTemplate[] {
  return [
    templateToLegacy(getTemplate("mdf-base-800")!),
    templateToLegacy(getTemplate("mdf-base-600")!),
    templateToLegacy(getTemplate("mdf-wall-600")!),
    templateToLegacy(getTemplate("mdf-doubleur-600")!),
    templateToLegacy(getTemplate("mdf-corner-900")!),
    templateToLegacy(getTemplate("alu-base-800")!),
    templateToLegacy(getTemplate("alu-base-600")!),
    templateToLegacy(getTemplate("alu-wall-600")!),
    templateToLegacy(getTemplate("alu-doubleur-600")!),
    templateToLegacy(getTemplate("alu-corner-900")!),
  ];
}

export function instanceToLegacy(c: CabinetInstance): LegacyCabinetInstance {
  const template = getTemplate(c.templateId);
  const spec = cuttingToSpec(buildCabinetCutting(c, 1));
  return {
    id: c.id,
    templateId: c.templateId,
    label: template?.name ?? c.templateId,
    material: toLegacyMaterial(c.material),
    width: c.dimensions.width,
    height: c.dimensions.height,
    depth: c.dimensions.depth,
    type: template?.geometryRef.hipTypeIndex ?? 0,
    isCorner: template?.category === "corner",
    yaw: yawFromPose(c.pose),
    position: [...c.pose.position] as [number, number, number],
    debitage: spec,
  };
}

export function instanceFromLegacy(
  c: LegacyCabinetInstance,
  opts?: { framesize?: number; addShelf?: boolean; wallId?: string },
): CabinetInstance {
  const material = toCanonicalMaterial(c.material);
  const template = getTemplate(c.templateId);
  const baseOpts = template
    ? defaultOptionsFromTemplate(template, material)
    : optionsFromLegacyFlags({ ...opts, material });
  return {
    id: c.id,
    templateId: c.templateId,
    material,
    dimensions: { width: c.width, height: c.height, depth: c.depth },
    pose: poseFromYaw(c.position, c.yaw),
    options: {
      ...baseOpts,
      shelfCount:
        opts?.addShelf != null
          ? opts.addShelf
            ? Math.max(1, baseOpts.shelfCount || 1)
            : 0
          : baseOpts.shelfCount,
      frameSizeM: opts?.framesize ?? baseOpts.frameSizeM,
    },
    wallId: opts?.wallId ?? "",
    band: template?.defaultBand ?? "bas",
    offsetAlongWallM: 0,
  };
}

export function draftFromLegacyTemplate(
  template: LegacyCabinetTemplate,
): LegacyPlacementDraft {
  return {
    templateId: template.id,
    label: template.label,
    material: template.material,
    width: template.width,
    height: template.height,
    depth: template.depth,
    type: template.type,
    isCorner: template.isCorner,
    debitage: structuredClone(template.debitage),
  };
}

/** Rebuild legacy débitage snapshot from dimensions (uses new rules). */
export function legacyDebitageForDims(
  material: LegacyMaterial,
  width: number,
  height: number,
  depth: number,
  opts?: {
    framesize?: number;
    addShelf?: boolean;
    index?: number;
    templateId?: string;
  },
): LegacyCabinetDebitageSpec {
  const mat = toCanonicalMaterial(material);
  const templateId =
    opts?.templateId ??
    (mat === "aluminum" ? "alu-base-800" : "mdf-base-800");
  const instance: CabinetInstance = {
    id: "tmp",
    templateId,
    material: mat,
    dimensions: { width, height, depth },
    pose: { position: [0, height / 2, 0], rotation: [0, 0, 0] },
    options: optionsFromLegacyFlags({ ...opts, material: mat }),
    wallId: "",
    band: "bas",
    offsetAlongWallM: 0,
  };
  return cuttingToSpec(buildCabinetCutting(instance, opts?.index ?? 1));
}

/** @deprecated Prefer ensureLayoutV2 — still used by transitional UI. */
export function layoutFromLegacyCabinets(
  cabinets: LegacyCabinetInstance[],
  gapM = 0.05,
): KitchenLayoutV2 {
  const material =
    cabinets[0] != null
      ? toCanonicalMaterial(cabinets[0].material)
      : "mdf";
  const walls = createDefaultWalls("straight");
  const wallId = walls[0]!.id;
  const total = cabinets.reduce((s, c) => s + c.width, 0);
  walls[0]!.lengthM = Math.max(walls[0]!.lengthM, total + 0.5);

  let offset = 0;
  const instances = cabinets.map((c) => {
    const inst = instanceFromLegacy(c, { wallId });
    const withOffset = { ...inst, wallId, offsetAlongWallM: offset };
    offset += c.width + gapM;
    return withOffset;
  });

  return migrateLayoutToV2({
    version: 2,
    unit: "m",
    gapM,
    systemMaterial: material,
    walls,
    cabinets: instances,
  });
}

export function legacyCabinetsFromLayout(
  layout: KitchenLayout,
): LegacyCabinetInstance[] {
  const v2 = ensureLayoutV2(layout);
  return v2.cabinets.map(instanceToLegacy);
}

/**
 * Collapse a layout into flat KitchenParams for current POST /generate.
 */
export function layoutToLegacyKitchenParams(
  layout: KitchenLayout,
  base?: Partial<KitchenParams> | null,
): KitchenParams {
  const v2 = ensureLayoutV2(layout);
  const merged = mergeKitchenParams(base);
  const n = v2.cabinets.length;
  const first = v2.cabinets[0];
  const dominant = v2.systemMaterial ?? first?.material ?? "mdf";

  return {
    ...merged,
    system_type:
      dominant === "aluminum"
        ? "aluminium"
        : merged.system_type === "aluminium"
          ? "mdf"
          : merged.system_type,
    cabinet_count: Math.max(1, n || merged.cabinet_count),
    cabinet_width: first?.dimensions.width ?? merged.cabinet_width,
    cabinet_height: first?.dimensions.height ?? merged.cabinet_height,
    cabinet_depth: first?.dimensions.depth ?? merged.cabinet_depth,
    cabinet_type:
      getTemplate(first?.templateId ?? "")?.geometryRef.hipTypeIndex ??
      merged.cabinet_type,
    gap_space: v2.gapM,
    add_shelf: (first?.options.shelfCount ?? 0) > 0,
    framesize: first?.options.frameSizeM ?? merged.framesize,
  };
}

export function dimensionsOf(c: {
  width: number;
  height: number;
  depth: number;
}): DimensionsM {
  return { width: c.width, height: c.height, depth: c.depth };
}

export { ensureLayoutV2, migrateLayoutToV2 };
