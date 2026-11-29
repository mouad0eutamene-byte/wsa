/** Public cabinet design module. */

export * from "./types";
export * from "./materials";
export * from "./rules";
export * from "./catalog";
export * from "./debitage-build";
export * from "./walls";
export * from "./placement";
export * from "./layout";
export * from "./phase6";
export {
  toCanonicalMaterial,
  toLegacyMaterial,
  poseFromYaw,
  yawFromPose,
  templateToLegacy,
  legacyTemplatesFromCatalog,
  instanceToLegacy,
  instanceFromLegacy,
  draftFromLegacyTemplate,
  legacyDebitageForDims,
  layoutFromLegacyCabinets,
  legacyCabinetsFromLayout,
  layoutToLegacyKitchenParams,
  dimensionsOf,
} from "./adapters";
export type {
  LegacyMaterial,
  LegacyCabinetDebitageSpec,
  LegacyCabinetTemplate,
  LegacyCabinetInstance,
  LegacyPlacementDraft,
} from "./adapters";
