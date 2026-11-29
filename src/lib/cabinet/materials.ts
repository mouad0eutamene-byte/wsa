/** Workshop material constants — tune against Excel, keep out of UI. */

import type { CabinetBand, CabinetMaterial } from "./types";

export type EdgeBandSpec = {
  id: string;
  label: string;
  thicknessMm: number;
};

export type BandDepthDefaults = Record<CabinetBand, number>;

export type BandElevationDefaults = {
  /** Floor elevation of cabinet bottom (meters). */
  basBottomM: number;
  /** Bottom of haut above floor. */
  hautBottomM: number;
  /** Default haut height used to stack doubleur when not measured. */
  hautHeightM: number;
  /** Gap between haut top and doubleur bottom. */
  doubleurGapM: number;
};

export type MdfMaterialRules = {
  material: "mdf";
  panelThicknessMm: number;
  backThicknessMm: number;
  shelfThicknessMm: number;
  edgeBand: EdgeBandSpec;
  sawKerfMm: number;
  wasteFactor: number;
  sideClearanceM: number;
  shelfInsetM: number;
  maxModuleWidthM: number;
  defaultDepths: BandDepthDefaults;
  elevations: BandElevationDefaults;
  construction: "carcase";
};

export type AluminumProfileSpec = {
  id: string;
  label: string;
  sectionMm: [number, number];
};

export type AluminumMaterialRules = {
  material: "aluminum";
  defaultFrameSizeM: number;
  verticalProfile: AluminumProfileSpec;
  horizontalProfile: AluminumProfileSpec;
  fillThicknessMm: number;
  fillMaterialLabel: string;
  wasteFactor: number;
  sawKerfMm: number;
  maxModuleWidthM: number;
  defaultDepths: BandDepthDefaults;
  elevations: BandElevationDefaults;
  construction: "frame_fill";
};

export type MaterialRules = MdfMaterialRules | AluminumMaterialRules;

const SHARED_ELEVATIONS: BandElevationDefaults = {
  basBottomM: 0,
  hautBottomM: 1.4,
  hautHeightM: 0.7,
  doubleurGapM: 0,
};

export const MATERIAL_RULES: Record<CabinetMaterial, MaterialRules> = {
  mdf: {
    material: "mdf",
    panelThicknessMm: 18,
    backThicknessMm: 3,
    shelfThicknessMm: 18,
    edgeBand: { id: "pvc-1", label: "PVC 1mm", thicknessMm: 1 },
    sawKerfMm: 3,
    wasteFactor: 0.08,
    sideClearanceM: 0,
    shelfInsetM: 0.01,
    maxModuleWidthM: 1.2,
    defaultDepths: {
      bas: 0.6,
      haut: 0.35,
      doubleur: 0.55,
    },
    elevations: SHARED_ELEVATIONS,
    construction: "carcase",
  },
  aluminum: {
    material: "aluminum",
    defaultFrameSizeM: 0.02,
    verticalProfile: {
      id: "sq-20",
      label: "20x20",
      sectionMm: [20, 20],
    },
    horizontalProfile: {
      id: "rect-20x20",
      label: "20x20",
      sectionMm: [20, 20],
    },
    fillThicknessMm: 4,
    fillMaterialLabel: "verre/aluminium",
    wasteFactor: 0.05,
    sawKerfMm: 2,
    maxModuleWidthM: 1.0,
    defaultDepths: {
      bas: 0.45,
      haut: 0.3,
      doubleur: 0.45,
    },
    elevations: {
      ...SHARED_ELEVATIONS,
      hautBottomM: 1.45,
      hautHeightM: 0.6,
    },
    construction: "frame_fill",
  },
};

export function getMaterialRules(material: CabinetMaterial): MaterialRules {
  return MATERIAL_RULES[material];
}

/** Bottom elevation for a band (meters above floor). */
export function bandElevationM(
  material: CabinetMaterial,
  band: CabinetBand,
  hautHeightOverrideM?: number,
): number {
  const { elevations } = getMaterialRules(material);
  if (band === "bas") return elevations.basBottomM;
  if (band === "haut") return elevations.hautBottomM;
  const hautH = hautHeightOverrideM ?? elevations.hautHeightM;
  return (
    elevations.hautBottomM + hautH + elevations.doubleurGapM
  );
}

export function defaultDepthForBand(
  material: CabinetMaterial,
  band: CabinetBand,
): number {
  return getMaterialRules(material).defaultDepths[band];
}

export function maxModuleWidth(material: CabinetMaterial): number {
  return getMaterialRules(material).maxModuleWidthM;
}
