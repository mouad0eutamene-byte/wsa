/**
 * Legacy façade — prefer `@/lib/cabinet` (placement / layout / types).
 * Kept so older imports keep resolving during the walls-first rewrite.
 */

export {
  legacyTemplatesFromCatalog as CABINET_TEMPLATES_FN,
  legacyDebitageForDims,
  draftFromLegacyTemplate,
} from "./cabinet/adapters";
export type {
  LegacyCabinetInstance as CabinetInstance,
  LegacyCabinetTemplate as CabinetTemplate,
  LegacyPlacementDraft as PlacementDraft,
  LegacyMaterial as CabinetMaterial,
  LegacyCabinetDebitageSpec as CabinetDebitageSpec,
} from "./cabinet/adapters";

import { legacyTemplatesFromCatalog } from "./cabinet/adapters";
import {
  overlaps2D as overlaps2DCanonical,
  type AddModuleResult,
} from "./cabinet/placement";
import type { CabinetInstance as CanonicalInstance } from "./cabinet/types";

export const CABINET_TEMPLATES = legacyTemplatesFromCatalog();

export function getTemplate(id: string) {
  return CABINET_TEMPLATES.find((t) => t.id === id);
}

export type PlacementMode =
  | "straightRight"
  | "straightLeft"
  | "turnRight"
  | "turnLeft";

export type Vec2 = { x: number; z: number };

export function rightAxis(yaw: number): Vec2 {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

export function forwardAxis(yaw: number): Vec2 {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

export function draftFromTemplate(
  template: (typeof CABINET_TEMPLATES)[number],
) {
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

/** Bridge legacy-shaped footprint to canonical overlap test. */
export function overlaps2D(
  a: {
    position: [number, number, number];
    yaw: number;
    width: number;
    depth: number;
  },
  b: {
    position: [number, number, number];
    yaw: number;
    width: number;
    depth: number;
  },
  epsilon = 1e-6,
): boolean {
  const toCanon = (c: typeof a): Pick<CanonicalInstance, "pose" | "dimensions"> => ({
    pose: { position: c.position, rotation: [0, c.yaw, 0] },
    dimensions: { width: c.width, height: 1, depth: c.depth },
  });
  return overlaps2DCanonical(toCanon(a), toCanon(b), epsilon);
}

export const PLACEMENT_MODE_LABELS: Record<PlacementMode, string> = {
  straightRight: "Droit — droite",
  straightLeft: "Droit — gauche",
  turnRight: "Angle 90° — droite",
  turnLeft: "Angle 90° — gauche",
};

export type { AddModuleResult };
