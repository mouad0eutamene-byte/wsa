/** KitchenLayout helpers: create, migrate v1→v2, normalize. */

import { getTemplate } from "./catalog";
import { recomputeAllPoses } from "./placement";
import type {
  CabinetBand,
  CabinetInstance,
  CabinetMaterial,
  KitchenLayout,
  KitchenLayoutV1,
  KitchenLayoutV2,
  KitchenWall,
} from "./types";
import { isLayoutV2 } from "./types";
import { createDefaultWalls, newWallId } from "./walls";

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyLayout(
  material: CabinetMaterial = "mdf",
  shape: "straight" | "L" | "U" = "straight",
  gapM = 0.02,
): KitchenLayoutV2 {
  return {
    version: 2,
    unit: "m",
    gapM,
    systemMaterial: material,
    walls: createDefaultWalls(shape),
    cabinets: [],
    appliances: [],
    countertop: null,
  };
}

function inferBand(instance: CabinetInstance): CabinetBand {
  if (instance.band) return instance.band;
  const template = getTemplate(instance.templateId);
  if (template?.defaultBand) return template.defaultBand;
  if (template?.category === "wall") return "haut";
  if (template?.category === "doubleur") return "doubleur";
  return "bas";
}

function normalizeInstance(
  c: CabinetInstance,
  wallId: string,
  index: number,
): CabinetInstance {
  const band = inferBand(c);
  const offset =
    typeof c.offsetAlongWallM === "number"
      ? c.offsetAlongWallM
      : index === 0
        ? 0
        : c.offsetAlongWallM ?? 0;
  return {
    ...c,
    wallId: c.wallId || wallId,
    band,
    offsetAlongWallM: offset,
    pose: c.pose ?? {
      position: [0, c.dimensions.height / 2, 0],
      rotation: [0, 0, 0],
    },
  };
}

/**
 * Estimate offsets along a single wall from existing world poses (best-effort).
 */
function offsetsFromPoses(
  cabinets: CabinetInstance[],
): CabinetInstance[] {
  if (cabinets.length === 0) return cabinets;
  const sorted = [...cabinets].sort(
    (a, b) => a.pose.position[0] - b.pose.position[0],
  );
  let cursor = 0;
  return sorted.map((c, i) => {
    const offset = i === 0 ? 0 : cursor;
    cursor = offset + c.dimensions.width;
    return { ...c, offsetAlongWallM: offset };
  });
}

export function migrateLayoutToV2(layout: KitchenLayout): KitchenLayoutV2 {
  if (isLayoutV2(layout)) {
    return normalizeLayoutV2(layout);
  }

  const v1 = layout as KitchenLayoutV1;
  const material: CabinetMaterial =
    v1.cabinets[0]?.material ?? "mdf";

  const totalWidth = v1.cabinets.reduce(
    (s, c) => s + (c.dimensions?.width ?? 0.6),
    0,
  );
  const wall: KitchenWall = {
    id: newWallId(),
    lengthM: Math.max(3.6, totalWidth + 0.5),
    angleDeg: 0,
    label: "Mur A",
  };

  const withIds = v1.cabinets.map((c, i) =>
    normalizeInstance(
      {
        ...c,
        dimensions: c.dimensions ?? { width: 0.6, height: 0.8, depth: 0.6 },
        options: c.options ?? {
          shelfCount: 0,
          handle: "none",
          doorStyle: "single",
          drawerCount: 0,
        },
        pose: c.pose ?? {
          position: [0, 0.4, 0.3],
          rotation: [0, 0, 0],
        },
        wallId: wall.id,
        band: "bas",
        offsetAlongWallM: 0,
      },
      wall.id,
      i,
    ),
  );

  const withOffsets = offsetsFromPoses(withIds).map((c) => ({
    ...c,
    wallId: wall.id,
    band: inferBand(c) === "bas" ? ("bas" as const) : inferBand(c),
  }));

  return normalizeLayoutV2({
    version: 2,
    unit: "m",
    gapM: v1.gapM ?? 0.02,
    systemMaterial: material,
    walls: [wall],
    cabinets: withOffsets,
    appliances: [],
    countertop: null,
  });
}

export function normalizeLayoutV2(layout: KitchenLayoutV2): KitchenLayoutV2 {
  const walls =
    layout.walls?.length > 0
      ? layout.walls
      : createDefaultWalls("straight");
  const wallId = walls[0]!.id;

  const cabinets = (layout.cabinets ?? []).map((c, i) =>
    normalizeInstance(c, c.wallId || wallId, i),
  );

  return recomputeAllPoses({
    version: 2,
    unit: "m",
    gapM: layout.gapM ?? 0.02,
    systemMaterial: layout.systemMaterial ?? "mdf",
    walls,
    cabinets,
    appliances: layout.appliances ?? [],
    countertop: layout.countertop ?? null,
  });
}

/** Accept any stored layout and return a ready v2 layout. */
export function ensureLayoutV2(
  layout: KitchenLayout | null | undefined,
  fallbackMaterial: CabinetMaterial = "mdf",
): KitchenLayoutV2 {
  if (!layout) return createEmptyLayout(fallbackMaterial);
  return migrateLayoutToV2(layout);
}

export function layoutCabinetsLengthM(layout: KitchenLayoutV2): number {
  return layout.cabinets.reduce((s, c) => s + c.dimensions.width, 0);
}

export function setLayoutMaterial(
  layout: KitchenLayoutV2,
  material: CabinetMaterial,
): KitchenLayoutV2 {
  return recomputeAllPoses({
    ...layout,
    systemMaterial: material,
    cabinets: layout.cabinets.map((c) => ({ ...c, material })),
  });
}

export function updateWall(
  layout: KitchenLayoutV2,
  wallId: string,
  patch: Partial<Pick<KitchenWall, "lengthM" | "angleDeg" | "label">>,
): KitchenLayoutV2 {
  const walls = layout.walls.map((w) =>
    w.id === wallId ? { ...w, ...patch } : w,
  );
  return recomputeAllPoses({ ...layout, walls });
}

export function addWall(
  layout: KitchenLayoutV2,
  lengthM = 2.4,
  angleDeg = 90,
): KitchenLayoutV2 {
  const n = layout.walls.length;
  const wall: KitchenWall = {
    id: newId("wall"),
    lengthM,
    angleDeg: n === 0 ? 0 : angleDeg,
    label: `Mur ${String.fromCharCode(65 + n)}`,
  };
  return recomputeAllPoses({
    ...layout,
    walls: [...layout.walls, wall],
  });
}

export function removeWall(
  layout: KitchenLayoutV2,
  wallId: string,
): KitchenLayoutV2 {
  if (layout.walls.length <= 1) return layout;
  return recomputeAllPoses({
    ...layout,
    walls: layout.walls.filter((w) => w.id !== wallId),
    cabinets: layout.cabinets.filter((c) => c.wallId !== wallId),
  });
}
