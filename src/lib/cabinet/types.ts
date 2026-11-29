/** Core cabinet design models (layout / débitage). Units: meters for geometry. */

export type CabinetMaterial = "mdf" | "aluminum";

/** Band along a wall — independent module runs. */
export type CabinetBand = "bas" | "haut" | "doubleur";

/**
 * Module family.
 * - base / wall / doubleur = bands
 * - corner = dedicated corner unit
 * - tall / colonne = reserved (Phase 6)
 */
export type CabinetCategory =
  | "base"
  | "wall"
  | "doubleur"
  | "corner"
  | "tall"
  | "colonne";

export type CornerKind = "l" | "blind" | "diagonal" | "filler";

export type DimensionsM = {
  width: number;
  height: number;
  depth: number;
};

export type Vec3 = [number, number, number];

/** World pose; layout uses rotation[1] (yaw around Y) in radians. */
export type CabinetPose = {
  position: Vec3;
  rotation: Vec3;
};

export type HandleType =
  | "none"
  | "bar_160"
  | "bar_192"
  | "knob"
  | "profile_gola";

export type DoorStyle = "none" | "single" | "double" | "drawer_stack";

export type CabinetOptions = {
  shelfCount: number;
  handle: HandleType;
  doorStyle: DoorStyle;
  drawerCount: number;
  /** Aluminum frame section in meters (e.g. 0.02). */
  frameSizeM?: number;
  /** When category is corner / filler. */
  cornerKind?: CornerKind;
};

export type AvailableParams = {
  shelves: { min: number; max: number; default: number };
  handles: HandleType[];
  doorStyles: DoorStyle[];
  drawers?: { min: number; max: number; default: number };
  frameSizeM?: { min: number; max: number; default: number };
  cornerKinds?: CornerKind[];
};

export type GeometryRef = {
  shapeId: string;
  /** HIP/HDA type when known, e.g. Sop/Cabinet::1.0 */
  hdaType?: string;
  /** Legacy Kitchen_Structure multiparm type index 0–4. */
  hipTypeIndex?: number;
};

export type CuttingRuleKey =
  | "mdf.box.standard"
  | "mdf.box.tall"
  | "mdf.box.doubleur"
  | "mdf.corner.l"
  | "mdf.corner.blind"
  | "mdf.corner.diagonal"
  | "aluminum.frame.panel"
  | "aluminum.corner.l"
  | "aluminum.corner.blind"
  | "aluminum.box.doubleur";

export type CabinetTemplate = {
  id: string;
  name: string;
  category: CabinetCategory;
  /** Preferred band when placing from catalog. */
  defaultBand: CabinetBand;
  supportedMaterials: CabinetMaterial[];
  defaultDimensions: DimensionsM;
  availableParams: AvailableParams;
  geometryRef: GeometryRef;
  cuttingRulesRef: CuttingRuleKey;
};

export type CabinetInstance = {
  id: string;
  templateId: string;
  material: CabinetMaterial;
  dimensions: DimensionsM;
  pose: CabinetPose;
  options: CabinetOptions;
  /** Wall this module sits on (layout v2). */
  wallId: string;
  /** Independent band. */
  band: CabinetBand;
  /**
   * Distance along the wall from wall start to the module's left (start) edge,
   * measured on the wall back line (meters).
   */
  offsetAlongWallM: number;
};

/** Wall segment: length + turn angle relative to previous wall. */
export type KitchenWall = {
  id: string;
  /** Usable run length along the wall (meters). */
  lengthM: number;
  /**
   * Turn from previous wall in degrees (CCW positive).
   * First wall is typically 0 (aligned to +X).
   * Interior L-corner is usually +90 or −90.
   */
  angleDeg: number;
  label?: string;
};

export type KitchenLayoutV1 = {
  version: 1;
  unit: "m";
  gapM: number;
  cabinets: CabinetInstance[];
};

export type KitchenLayoutV2 = {
  version: 2;
  unit: "m";
  gapM: number;
  systemMaterial: CabinetMaterial;
  walls: KitchenWall[];
  cabinets: CabinetInstance[];
  /**
   * Phase 6 placeholders — unused in v1.
   * Kept so storage can grow without another schema break.
   */
  appliances?: KitchenAppliance[];
  countertop?: KitchenCountertop | null;
};

export type KitchenApplianceKind = "sink" | "cooker";

export type KitchenAppliance = {
  id: string;
  kind: KitchenApplianceKind;
  wallId: string;
  offsetAlongWallM: number;
  widthM: number;
  depthM: number;
};

export type KitchenCountertop = {
  thicknessM: number;
  overhangM: number;
  materialLabel: string;
};

export type KitchenLayout = KitchenLayoutV1 | KitchenLayoutV2;

export function isLayoutV2(layout: KitchenLayout): layout is KitchenLayoutV2 {
  return layout.version === 2;
}

export function defaultOptionsFromTemplate(
  template: CabinetTemplate,
  material: CabinetMaterial,
): CabinetOptions {
  const p = template.availableParams;
  const frame =
    material === "aluminum"
      ? (p.frameSizeM?.default ?? 0.02)
      : undefined;
  return {
    shelfCount: p.shelves.default,
    handle: p.handles[0] ?? "none",
    doorStyle: p.doorStyles[0] ?? "single",
    drawerCount: p.drawers?.default ?? 0,
    frameSizeM: frame,
    cornerKind:
      template.category === "corner"
        ? (p.cornerKinds?.[0] ?? "l")
        : undefined,
  };
}

export function createInstanceFromTemplate(
  template: CabinetTemplate,
  material: CabinetMaterial,
  overrides?: Partial<
    Pick<
      CabinetInstance,
      | "dimensions"
      | "options"
      | "pose"
      | "wallId"
      | "band"
      | "offsetAlongWallM"
    >
  >,
): Omit<CabinetInstance, "id"> {
  if (!template.supportedMaterials.includes(material)) {
    throw new Error(
      `Material "${material}" not supported by template ${template.id}`,
    );
  }
  return {
    templateId: template.id,
    material,
    dimensions: { ...template.defaultDimensions, ...overrides?.dimensions },
    pose: overrides?.pose ?? {
      position: [0, template.defaultDimensions.height / 2, 0],
      rotation: [0, 0, 0],
    },
    options: {
      ...defaultOptionsFromTemplate(template, material),
      ...overrides?.options,
    },
    wallId: overrides?.wallId ?? "",
    band: overrides?.band ?? template.defaultBand,
    offsetAlongWallM: overrides?.offsetAlongWallM ?? 0,
  };
}

export const BAND_LABELS: Record<CabinetBand, string> = {
  bas: "Bas",
  haut: "Haut",
  doubleur: "Doubleur",
};

export const CORNER_KIND_LABELS: Record<CornerKind, string> = {
  l: "Angle L",
  blind: "Angle aveugle",
  diagonal: "Angle diagonal",
  filler: "Joue / filler",
};
