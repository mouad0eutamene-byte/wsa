/** Wall-band placement, corner junctions, overlap checks. */

import { bandElevationM } from "./materials";
import type {
  CabinetBand,
  CabinetInstance,
  CabinetMaterial,
  CornerKind,
  DimensionsM,
  KitchenLayoutV2,
  KitchenWall,
} from "./types";
import {
  computeWallFrames,
  getWallFrame,
  poseOnWall,
  type Vec2,
  type WallFrame,
} from "./walls";

export type PlacementMode =
  | "append"
  | "prepend"
  | "cornerL"
  | "cornerBlind"
  | "cornerDiagonal"
  | "filler";

export function newCabinetId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `cab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function rightAxis(yaw: number): Vec2 {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

function forwardAxis(yaw: number): Vec2 {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.z * b.z;
}

function projectObb(
  center: Vec2,
  yaw: number,
  width: number,
  depth: number,
  axis: Vec2,
): [number, number] {
  const R = rightAxis(yaw);
  const F = forwardAxis(yaw);
  const extent =
    (width / 2) * Math.abs(dot(R, axis)) + (depth / 2) * Math.abs(dot(F, axis));
  const mid = dot(center, axis);
  return [mid - extent, mid + extent];
}

export function overlaps2D(
  a: Pick<CabinetInstance, "pose" | "dimensions">,
  b: Pick<CabinetInstance, "pose" | "dimensions">,
  epsilon = 1e-6,
): boolean {
  const ca: Vec2 = { x: a.pose.position[0], z: a.pose.position[2] };
  const cb: Vec2 = { x: b.pose.position[0], z: b.pose.position[2] };
  const yawA = a.pose.rotation[1] ?? 0;
  const yawB = b.pose.rotation[1] ?? 0;
  const axes: Vec2[] = [
    rightAxis(yawA),
    forwardAxis(yawA),
    rightAxis(yawB),
    forwardAxis(yawB),
  ];

  for (const axis of axes) {
    const len = Math.hypot(axis.x, axis.z);
    if (len < epsilon) continue;
    const n: Vec2 = { x: axis.x / len, z: axis.z / len };
    const [minA, maxA] = projectObb(
      ca,
      yawA,
      a.dimensions.width,
      a.dimensions.depth,
      n,
    );
    const [minB, maxB] = projectObb(
      cb,
      yawB,
      b.dimensions.width,
      b.dimensions.depth,
      n,
    );
    if (maxA < minB - epsilon || maxB < minA - epsilon) {
      return false;
    }
  }
  return true;
}

/** Same-band footprint overlap only (haut may sit above bas). */
export function findBandOverlaps(
  candidate: CabinetInstance,
  cabinets: CabinetInstance[],
  epsilon = 1e-6,
): string[] {
  return cabinets
    .filter(
      (c) =>
        c.id !== candidate.id &&
        c.band === candidate.band &&
        overlaps2D(candidate, c, epsilon),
    )
    .map((c) => c.id);
}

export function cabinetsOnWallBand(
  cabinets: CabinetInstance[],
  wallId: string,
  band: CabinetBand,
): CabinetInstance[] {
  return cabinets
    .filter((c) => c.wallId === wallId && c.band === band)
    .sort((a, b) => a.offsetAlongWallM - b.offsetAlongWallM);
}

export function runOccupiedEnd(
  cabinets: CabinetInstance[],
  wallId: string,
  band: CabinetBand,
  gapM: number,
): number {
  const run = cabinetsOnWallBand(cabinets, wallId, band);
  if (run.length === 0) return 0;
  const last = run[run.length - 1]!;
  return last.offsetAlongWallM + last.dimensions.width + gapM;
}

export function nextAppendOffset(
  layout: KitchenLayoutV2,
  wallId: string,
  band: CabinetBand,
): number {
  return runOccupiedEnd(layout.cabinets, wallId, band, layout.gapM);
}

/** Recompute world pose from wall/band/offset. */
export function applyPoseFromWall(
  instance: CabinetInstance,
  walls: KitchenWall[],
  material: CabinetMaterial,
  hautHeightHintM?: number,
): CabinetInstance {
  const frame = getWallFrame(walls, instance.wallId);
  if (!frame) return instance;
  const elev = bandElevationM(material, instance.band, hautHeightHintM);
  const pose = poseOnWall(
    frame,
    instance.offsetAlongWallM,
    instance.dimensions.width,
    instance.dimensions.depth,
    elev,
    instance.dimensions.height,
  );
  return {
    ...instance,
    pose: {
      position: pose.position,
      rotation: [0, pose.yaw, 0],
    },
  };
}

export function recomputeAllPoses(layout: KitchenLayoutV2): KitchenLayoutV2 {
  const frames = computeWallFrames(layout.walls);
  const hautHeights = new Map<string, number>();
  for (const c of layout.cabinets) {
    if (c.band === "haut") {
      const prev = hautHeights.get(c.wallId) ?? 0;
      hautHeights.set(c.wallId, Math.max(prev, c.dimensions.height));
    }
  }

  const cabinets = layout.cabinets.map((c) => {
    const frame = frames.find((f) => f.wall.id === c.wallId);
    if (!frame) return c;
    const hautH = hautHeights.get(c.wallId);
    return applyPoseFromWall(
      c,
      layout.walls,
      layout.systemMaterial,
      hautH,
    );
  });

  return { ...layout, cabinets };
}

export type AddModuleDraft = {
  templateId: string;
  material: CabinetMaterial;
  dimensions: DimensionsM;
  options: CabinetInstance["options"];
  wallId: string;
  band: CabinetBand;
  /** If omitted, append after last on band. */
  offsetAlongWallM?: number;
  cornerKind?: CornerKind;
};

export type AddModuleResult =
  | { ok: true; layout: KitchenLayoutV2; added: CabinetInstance }
  | { ok: false; reason: string; overlaps?: string[] };

/**
 * Place a module on a wall band. Corner kinds use larger footprint and
 * sit at the start of the wall (or after previous) without overlapping
 * same-band neighbours.
 */
export function addModuleToLayout(
  layout: KitchenLayoutV2,
  draft: AddModuleDraft,
): AddModuleResult {
  const wall = layout.walls.find((w) => w.id === draft.wallId);
  if (!wall) {
    return { ok: false, reason: "Mur introuvable." };
  }

  const offset =
    draft.offsetAlongWallM ??
    nextAppendOffset(layout, draft.wallId, draft.band);

  if (offset + draft.dimensions.width > wall.lengthM + 1e-6) {
    return {
      ok: false,
      reason: `Dépassement du mur (${wall.lengthM.toFixed(2)} m). Raccourcis le module ou allonge le mur.`,
    };
  }

  const options = {
    ...draft.options,
    cornerKind: draft.cornerKind ?? draft.options.cornerKind,
  };

  let added: CabinetInstance = {
    id: newCabinetId(),
    templateId: draft.templateId,
    material: draft.material,
    dimensions: { ...draft.dimensions },
    pose: { position: [0, 0, 0], rotation: [0, 0, 0] },
    options,
    wallId: draft.wallId,
    band: draft.band,
    offsetAlongWallM: offset,
  };

  added = applyPoseFromWall(added, layout.walls, layout.systemMaterial);

  const overlaps = findBandOverlaps(added, layout.cabinets);
  if (overlaps.length > 0) {
    return {
      ok: false,
      reason: "Chevauchement sur cette bande.",
      overlaps,
    };
  }

  const next = recomputeAllPoses({
    ...layout,
    cabinets: [...layout.cabinets, added],
  });
  const placed = next.cabinets.find((c) => c.id === added.id)!;
  return { ok: true, layout: next, added: placed };
}

/**
 * At a wall junction: shorten the last module on previous wall and/or
 * first on next wall so they clear each other's depth, then optionally
 * insert a corner unit on the destination wall.
 */
export function resolveCornerJunction(
  layout: KitchenLayoutV2,
  fromWallId: string,
  toWallId: string,
  band: CabinetBand,
  mode: "corner" | "filler",
  cornerDraft?: AddModuleDraft,
): AddModuleResult {
  const frames = computeWallFrames(layout.walls);
  const from = frames.find((f) => f.wall.id === fromWallId);
  const to = frames.find((f) => f.wall.id === toWallId);
  if (!from || !to) {
    return { ok: false, reason: "Coins: murs invalides." };
  }

  let cabinets = [...layout.cabinets];
  const fromRun = cabinetsOnWallBand(cabinets, fromWallId, band);
  const last = fromRun[fromRun.length - 1];

  // Clear corner square: leave room for `to` wall depth on the from wall end
  if (last) {
    const clear = Math.max(
      last.dimensions.depth,
      cabinetsOnWallBand(cabinets, toWallId, band)[0]?.dimensions.depth ??
        last.dimensions.depth,
    );
    const maxEnd = from.wall.lengthM - clear - layout.gapM;
    const end = last.offsetAlongWallM + last.dimensions.width;
    if (end > maxEnd && maxEnd > last.offsetAlongWallM) {
      const newWidth = Math.max(0.3, maxEnd - last.offsetAlongWallM);
      cabinets = cabinets.map((c) =>
        c.id === last.id
          ? {
              ...c,
              dimensions: { ...c.dimensions, width: newWidth },
            }
          : c,
      );
    }
  }

  let nextLayout = recomputeAllPoses({ ...layout, cabinets });

  if (mode === "corner" && cornerDraft) {
    const firstOnTo = cabinetsOnWallBand(
      nextLayout.cabinets,
      toWallId,
      band,
    )[0];
    const cornerWidth = cornerDraft.dimensions.width;
    // Shift existing modules on destination wall
    if (firstOnTo) {
      const shift = cornerWidth + nextLayout.gapM - firstOnTo.offsetAlongWallM;
      if (shift > 0) {
        nextLayout = {
          ...nextLayout,
          cabinets: nextLayout.cabinets.map((c) =>
            c.wallId === toWallId && c.band === band
              ? {
                  ...c,
                  offsetAlongWallM: c.offsetAlongWallM + shift,
                }
              : c,
          ),
        };
      }
    }

    return addModuleToLayout(nextLayout, {
      ...cornerDraft,
      wallId: toWallId,
      band,
      offsetAlongWallM: 0,
    });
  }

  // Filler: insert thin filler at start of destination wall
  if (mode === "filler" && cornerDraft) {
    return addModuleToLayout(nextLayout, {
      ...cornerDraft,
      wallId: toWallId,
      band,
      offsetAlongWallM: 0,
      dimensions: {
        ...cornerDraft.dimensions,
        width: Math.min(0.1, cornerDraft.dimensions.width),
      },
      cornerKind: "filler",
    });
  }

  return {
    ok: true,
    layout: nextLayout,
    added: nextLayout.cabinets[nextLayout.cabinets.length - 1]!,
  };
}

export function updateModuleDimensions(
  layout: KitchenLayoutV2,
  id: string,
  dims: Partial<DimensionsM>,
): AddModuleResult {
  const target = layout.cabinets.find((c) => c.id === id);
  if (!target) return { ok: false, reason: "Armoire introuvable." };

  const wall = layout.walls.find((w) => w.id === target.wallId);
  const nextDims = { ...target.dimensions, ...dims };
  if (wall && target.offsetAlongWallM + nextDims.width > wall.lengthM + 1e-6) {
    return {
      ok: false,
      reason: "Largeur trop grande pour ce mur.",
    };
  }

  const cabinets = layout.cabinets.map((c) =>
    c.id === id ? { ...c, dimensions: nextDims } : c,
  );
  const next = recomputeAllPoses({ ...layout, cabinets });
  const updated = next.cabinets.find((c) => c.id === id)!;
  const overlaps = findBandOverlaps(updated, next.cabinets);
  if (overlaps.length > 0) {
    return { ok: false, reason: "Chevauchement après redimensionnement.", overlaps };
  }
  return { ok: true, layout: next, added: updated };
}

export function wallPolylinePoints(walls: KitchenWall[]): Vec2[] {
  const frames = computeWallFrames(walls);
  if (frames.length === 0) return [{ x: 0, z: 0 }];
  const pts: Vec2[] = [{ ...frames[0]!.origin }];
  for (const f of frames) {
    pts.push({ ...f.end });
  }
  return pts;
}

export type { WallFrame };
