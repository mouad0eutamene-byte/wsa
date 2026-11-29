/** Frozen cabinet template catalog. */

import type { AvailableParams, CabinetBand, CabinetTemplate } from "./types";

const MDF_BASE_PARAMS: AvailableParams = {
  shelves: { min: 0, max: 3, default: 0 },
  handles: ["bar_160", "knob", "none"],
  doorStyles: ["single", "double", "drawer_stack"],
  drawers: { min: 0, max: 4, default: 0 },
};

const MDF_WALL_PARAMS: AvailableParams = {
  shelves: { min: 0, max: 2, default: 1 },
  handles: ["bar_160", "knob", "none"],
  doorStyles: ["single", "double"],
};

const MDF_DOUBLEUR_PARAMS: AvailableParams = {
  shelves: { min: 0, max: 2, default: 1 },
  handles: ["bar_160", "knob", "none"],
  doorStyles: ["single", "double"],
};

const MDF_TALL_PARAMS: AvailableParams = {
  shelves: { min: 0, max: 5, default: 2 },
  handles: ["bar_160", "bar_192", "knob", "none"],
  doorStyles: ["single", "double"],
};

const MDF_CORNER_PARAMS: AvailableParams = {
  ...MDF_BASE_PARAMS,
  doorStyles: ["single", "none"],
  cornerKinds: ["l", "blind", "diagonal"],
};

const ALU_PARAMS: AvailableParams = {
  shelves: { min: 0, max: 0, default: 0 },
  handles: ["none", "profile_gola"],
  doorStyles: ["single", "none"],
  frameSizeM: { min: 0.015, max: 0.04, default: 0.02 },
};

const ALU_CORNER_PARAMS: AvailableParams = {
  ...ALU_PARAMS,
  cornerKinds: ["l", "blind", "diagonal"],
};

/** Frozen catalog — never mutate; clone into instances on place. */
export const CABINET_TEMPLATES: readonly CabinetTemplate[] = [
  {
    id: "mdf-base-800",
    name: "MDF bas 800",
    category: "base",
    defaultBand: "bas",
    supportedMaterials: ["mdf"],
    defaultDimensions: { width: 0.8, height: 0.8, depth: 0.6 },
    availableParams: MDF_BASE_PARAMS,
    geometryRef: {
      shapeId: "cabinet-mdf-base",
      hdaType: "Sop/Cabinet::1.0",
      hipTypeIndex: 0,
    },
    cuttingRulesRef: "mdf.box.standard",
  },
  {
    id: "mdf-base-600",
    name: "MDF bas 600",
    category: "base",
    defaultBand: "bas",
    supportedMaterials: ["mdf"],
    defaultDimensions: { width: 0.6, height: 0.8, depth: 0.6 },
    availableParams: MDF_BASE_PARAMS,
    geometryRef: {
      shapeId: "cabinet-mdf-base",
      hdaType: "Sop/Cabinet::1.0",
      hipTypeIndex: 0,
    },
    cuttingRulesRef: "mdf.box.standard",
  },
  {
    id: "mdf-wall-600",
    name: "MDF haut 600",
    category: "wall",
    defaultBand: "haut",
    supportedMaterials: ["mdf"],
    defaultDimensions: { width: 0.6, height: 0.7, depth: 0.35 },
    availableParams: MDF_WALL_PARAMS,
    geometryRef: {
      shapeId: "cabinet-mdf-wall",
      hdaType: "Sop/Cabinet::1.0",
      hipTypeIndex: 1,
    },
    cuttingRulesRef: "mdf.box.standard",
  },
  {
    id: "mdf-doubleur-600",
    name: "MDF doubleur 600",
    category: "doubleur",
    defaultBand: "doubleur",
    supportedMaterials: ["mdf"],
    defaultDimensions: { width: 0.6, height: 0.4, depth: 0.55 },
    availableParams: MDF_DOUBLEUR_PARAMS,
    geometryRef: {
      shapeId: "cabinet-mdf-doubleur",
      hdaType: "Sop/Cabinet::1.0",
      hipTypeIndex: 1,
    },
    cuttingRulesRef: "mdf.box.doubleur",
  },
  {
    id: "mdf-tall-600",
    name: "MDF colonne 600 (réservé)",
    category: "tall",
    defaultBand: "bas",
    supportedMaterials: ["mdf"],
    defaultDimensions: { width: 0.6, height: 2.1, depth: 0.6 },
    availableParams: MDF_TALL_PARAMS,
    geometryRef: {
      shapeId: "cabinet-mdf-tall",
      hdaType: "Sop/Cabinet::1.0",
      hipTypeIndex: 1,
    },
    cuttingRulesRef: "mdf.box.tall",
  },
  {
    id: "mdf-corner-900",
    name: "MDF angle 900",
    category: "corner",
    defaultBand: "bas",
    supportedMaterials: ["mdf"],
    defaultDimensions: { width: 0.9, height: 0.8, depth: 0.9 },
    availableParams: MDF_CORNER_PARAMS,
    geometryRef: {
      shapeId: "cabinet-mdf-corner",
      hdaType: "Sop/Cabinet::1.0",
      hipTypeIndex: 2,
    },
    cuttingRulesRef: "mdf.corner.l",
  },
  {
    id: "alu-base-800",
    name: "Alu bas 800",
    category: "base",
    defaultBand: "bas",
    supportedMaterials: ["aluminum"],
    defaultDimensions: { width: 0.8, height: 0.9, depth: 0.45 },
    availableParams: ALU_PARAMS,
    geometryRef: {
      shapeId: "aluminum-cabinet",
      hdaType: "Sop/Aluminum_Cabinet::1.0",
      hipTypeIndex: 3,
    },
    cuttingRulesRef: "aluminum.frame.panel",
  },
  {
    id: "alu-base-600",
    name: "Alu bas 600",
    category: "base",
    defaultBand: "bas",
    supportedMaterials: ["aluminum"],
    defaultDimensions: { width: 0.6, height: 0.9, depth: 0.45 },
    availableParams: ALU_PARAMS,
    geometryRef: {
      shapeId: "aluminum-cabinet",
      hdaType: "Sop/Aluminum_Cabinet::1.0",
      hipTypeIndex: 3,
    },
    cuttingRulesRef: "aluminum.frame.panel",
  },
  {
    id: "alu-wall-600",
    name: "Alu haut 600",
    category: "wall",
    defaultBand: "haut",
    supportedMaterials: ["aluminum"],
    defaultDimensions: { width: 0.6, height: 0.6, depth: 0.3 },
    availableParams: ALU_PARAMS,
    geometryRef: {
      shapeId: "aluminum-cabinet-wall",
      hdaType: "Sop/Aluminum_Cabinet::1.0",
      hipTypeIndex: 3,
    },
    cuttingRulesRef: "aluminum.frame.panel",
  },
  {
    id: "alu-doubleur-600",
    name: "Alu doubleur 600",
    category: "doubleur",
    defaultBand: "doubleur",
    supportedMaterials: ["aluminum"],
    defaultDimensions: { width: 0.6, height: 0.4, depth: 0.45 },
    availableParams: ALU_PARAMS,
    geometryRef: {
      shapeId: "aluminum-cabinet-doubleur",
      hdaType: "Sop/Aluminum_Cabinet::1.0",
      hipTypeIndex: 3,
    },
    cuttingRulesRef: "aluminum.box.doubleur",
  },
  {
    id: "alu-corner-900",
    name: "Alu angle 900",
    category: "corner",
    defaultBand: "bas",
    supportedMaterials: ["aluminum"],
    defaultDimensions: { width: 0.9, height: 0.9, depth: 0.9 },
    availableParams: ALU_CORNER_PARAMS,
    geometryRef: {
      shapeId: "aluminum-cabinet-corner",
      hdaType: "Sop/Aluminum_Cabinet::1.0",
      hipTypeIndex: 2,
    },
    cuttingRulesRef: "aluminum.corner.l",
  },
];

export function getTemplate(id: string): CabinetTemplate | undefined {
  return CABINET_TEMPLATES.find((t) => t.id === id);
}

export function templatesForMaterial(
  material: CabinetTemplate["supportedMaterials"][number],
): CabinetTemplate[] {
  return CABINET_TEMPLATES.filter((t) =>
    t.supportedMaterials.includes(material),
  );
}

/** Catalog for designer: exclude reserved colonne/tall until Phase 6. */
export function templatesForDesigner(
  material: CabinetTemplate["supportedMaterials"][number],
  band?: CabinetBand,
): CabinetTemplate[] {
  return templatesForMaterial(material).filter((t) => {
    if (t.category === "tall" || t.category === "colonne") return false;
    if (!band) return true;
    if (t.category === "corner") {
      return band === "bas" || band === "haut";
    }
    return t.defaultBand === band;
  });
}
