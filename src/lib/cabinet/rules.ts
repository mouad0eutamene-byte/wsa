/** Cutting rule registry — formulas keyed for Excel validation. */

import type {
  DebitageEdge,
  DebitageHardware,
  DebitagePanel,
  DebitageProfile,
} from "@/lib/debitage";

import type {
  AluminumMaterialRules,
  MaterialRules,
  MdfMaterialRules,
} from "./materials";
import { getMaterialRules } from "./materials";
import type {
  CabinetInstance,
  CabinetOptions,
  CuttingRuleKey,
} from "./types";

const EDGE_ALL: DebitageEdge = { L1: true, L2: true, W1: true, W2: true };
const EDGE_LEN: DebitageEdge = { L1: true, L2: true, W1: false, W2: false };
const EDGE_NONE: DebitageEdge = { L1: false, L2: false, W1: false, W2: false };

function mm(meters: number): number {
  return Math.max(1, Math.round(meters * 1000));
}

export type CuttingLine =
  | ({ kind: "panel" } & DebitagePanel & {
      partKey: string;
      formulaId: string;
      sourceCabinetId: string;
      excel?: { sheet: string; partCode: string };
    })
  | ({ kind: "profile" } & DebitageProfile & {
      partKey: string;
      formulaId: string;
      sourceCabinetId: string;
      excel?: { sheet: string; partCode: string };
    })
  | ({ kind: "hardware" } & DebitageHardware & {
      partKey: string;
      formulaId: string;
      sourceCabinetId: string;
      excel?: { sheet: string; partCode: string };
    });

export type CuttingRuleFn = (
  instance: CabinetInstance,
  rules: MaterialRules,
  ctx: { index: number },
) => CuttingLine[];

export type CuttingRuleRegistry = Record<CuttingRuleKey, CuttingRuleFn>;

function handleRef(handle: CabinetOptions["handle"]): string {
  switch (handle) {
    case "bar_160":
      return "handle-160";
    case "bar_192":
      return "handle-192";
    case "knob":
      return "handle-knob";
    case "profile_gola":
      return "gola-profile";
    default:
      return "";
  }
}

function mdfBoxRule(
  instance: CabinetInstance,
  rules: MaterialRules,
  ctx: { index: number },
  variant: "standard" | "tall" | "corner" | "doubleur" | "blind" | "diagonal",
): CuttingLine[] {
  if (rules.material !== "mdf") return [];
  const mdf = rules as MdfMaterialRules;
  const i = ctx.index;
  const id = instance.id;
  const { width: W, height: H, depth: D } = instance.dimensions;
  const thick = mdf.panelThicknessMm;
  const chant = mdf.edgeBand.label;
  const inset = mdf.shelfInsetM;
  const lines: CuttingLine[] = [];

  const panel = (
    partKey: string,
    formulaId: string,
    name: string,
    lengthM: number,
    widthM: number,
    thicknessMm: number,
    edge: DebitageEdge,
    qty = 1,
    excelPart?: string,
  ): CuttingLine => ({
    kind: "panel",
    partKey,
    formulaId,
    sourceCabinetId: id,
    name,
    qty,
    length_mm: mm(lengthM),
    width_mm: mm(widthM),
    thickness_mm: thicknessMm,
    material: "mdf",
    chant,
    edge: { ...edge },
    excel: excelPart
      ? { sheet: "MDF", partCode: excelPart }
      : undefined,
  });

  lines.push(
    panel(
      "side_left",
      "mdf.side = D x H",
      `Côté G${i}`,
      D,
      H,
      thick,
      EDGE_ALL,
      1,
      "COTE_G",
    ),
    panel(
      "side_right",
      "mdf.side = D x H",
      `Côté D${i}`,
      D,
      H,
      thick,
      EDGE_ALL,
      1,
      "COTE_D",
    ),
    panel(
      "top_bottom",
      "mdf.top_bottom = W x D",
      `Dessus/Fond${i}`,
      W,
      D,
      thick,
      EDGE_LEN,
      2,
      "DESSUS_FOND",
    ),
  );

  if (instance.options.doorStyle !== "none") {
    const doorQty =
      instance.options.doorStyle === "double"
        ? 2
        : instance.options.doorStyle === "drawer_stack"
          ? Math.max(1, instance.options.drawerCount)
          : 1;
    const doorW =
      instance.options.doorStyle === "double" ? W / 2 : W;
    const doorH =
      instance.options.doorStyle === "drawer_stack"
        ? H / Math.max(1, instance.options.drawerCount)
        : H;
    lines.push(
      panel(
        "door",
        "mdf.door = W x H (style)",
        `Façade${i}`,
        doorW,
        doorH,
        thick,
        EDGE_ALL,
        doorQty,
        "FACADE",
      ),
    );
  }

  const skipBack =
    variant === "corner" || variant === "blind" || variant === "diagonal";
  if (!skipBack) {
    lines.push(
      panel(
        "back",
        "mdf.back = W x H",
        `Fond arrière${i}`,
        Math.max(0.05, W - mdf.sideClearanceM * 2),
        Math.max(0.05, H - mdf.sideClearanceM * 2),
        mdf.backThicknessMm,
        EDGE_NONE,
        1,
        "FOND",
      ),
    );
  }

  if (variant === "blind") {
    lines.push(
      panel(
        "blind_filler",
        "mdf.blind = (D*0.5) x H",
        `Joue aveugle${i}`,
        Math.max(0.05, D * 0.5),
        H,
        thick,
        EDGE_ALL,
        1,
        "JOUE_AVEUGLE",
      ),
    );
  }

  if (variant === "diagonal") {
    lines.push(
      panel(
        "diagonal_front",
        "mdf.diag = W x H",
        `Façade diagonale${i}`,
        W,
        H,
        thick,
        EDGE_ALL,
        1,
        "FACADE_DIAG",
      ),
    );
  }

  if (variant === "doubleur") {
    lines.push({
      kind: "hardware",
      partKey: "doubleur_bracket",
      formulaId: "mdf.hw.doubleur",
      sourceCabinetId: id,
      name: `Support doubleur ${i}`,
      qty: 2,
      ref: "bracket-doubleur",
      excel: { sheet: "Quincaillerie", partCode: "BRACKET_DBL" },
    });
  }

  const shelfCount = Math.max(0, instance.options.shelfCount);
  if (shelfCount > 0) {
    lines.push(
      panel(
        "shelf",
        "mdf.shelf = (W-2*inset) x (D-inset)",
        `Étagère${i}`,
        Math.max(0.05, W - inset * 2),
        Math.max(0.05, D - inset),
        mdf.shelfThicknessMm,
        EDGE_LEN,
        shelfCount,
        "ETAGERE",
      ),
    );
  }

  if (instance.options.doorStyle !== "none") {
    const hingeQty =
      instance.options.doorStyle === "double"
        ? 4
        : instance.options.doorStyle === "drawer_stack"
          ? 0
          : 2;
    if (hingeQty > 0) {
      lines.push({
        kind: "hardware",
        partKey: "hinge",
        formulaId: "mdf.hw.hinge",
        sourceCabinetId: id,
        name: `Charnières ${i}`,
        qty: hingeQty,
        ref: "hinge-soft-35",
        excel: { sheet: "Quincaillerie", partCode: "HINGE" },
      });
    }
  }

  const href = handleRef(instance.options.handle);
  if (href) {
    const handleQty =
      instance.options.doorStyle === "double"
        ? 2
        : instance.options.doorStyle === "drawer_stack"
          ? Math.max(1, instance.options.drawerCount)
          : 1;
    lines.push({
      kind: "hardware",
      partKey: "handle",
      formulaId: "mdf.hw.handle",
      sourceCabinetId: id,
      name: `Poignée ${i}`,
      qty: handleQty,
      ref: href,
      excel: { sheet: "Quincaillerie", partCode: "HANDLE" },
    });
  }

  return lines;
}

function aluminumFrameRule(
  instance: CabinetInstance,
  rules: MaterialRules,
  ctx: { index: number },
): CuttingLine[] {
  if (rules.material !== "aluminum") return [];
  const alu = rules as AluminumMaterialRules;
  const i = ctx.index;
  const id = instance.id;
  const { width: W, height: H } = instance.dimensions;
  const frame = instance.options.frameSizeM ?? alu.defaultFrameSizeM;
  const fsMm = Math.round(frame * 1000);
  /** Live frame size so débitage tracks options.frameSizeM (catalog defaults 20×20). */
  const vLabel =
    fsMm === alu.verticalProfile.sectionMm[0]
      ? alu.verticalProfile.label
      : `${fsMm}x${fsMm}`;
  const hLabel =
    fsMm === alu.horizontalProfile.sectionMm[0]
      ? alu.horizontalProfile.label
      : `${fsMm}x20`;

  const lines: CuttingLine[] = [
    {
      kind: "profile",
      partKey: "vertical",
      formulaId: "alu.vertical = H",
      sourceCabinetId: id,
      name: `Montant vertical ${i}`,
      qty: 2,
      length_mm: mm(H),
      profile: vLabel,
      material: "aluminium",
      excel: { sheet: "Alu", partCode: "MONTANT_V" },
    },
    {
      kind: "profile",
      partKey: "horizontal",
      formulaId: "alu.horizontal = W",
      sourceCabinetId: id,
      name: `Traverse horizontale ${i}`,
      qty: 2,
      length_mm: mm(W),
      profile: hLabel,
      material: "aluminium",
      excel: { sheet: "Alu", partCode: "TRAVERSE_H" },
    },
    {
      kind: "panel",
      partKey: "fill",
      formulaId: "alu.fill = (W-2F) x (H-2F)",
      sourceCabinetId: id,
      name: `Panneau remplissage ${i}`,
      qty: 1,
      length_mm: mm(Math.max(0.05, W - frame * 2)),
      width_mm: mm(Math.max(0.05, H - frame * 2)),
      thickness_mm: alu.fillThicknessMm,
      material: alu.fillMaterialLabel,
      chant: "",
      edge: { ...EDGE_NONE },
      excel: { sheet: "Alu", partCode: "REMPLISSAGE" },
    },
    {
      kind: "hardware",
      partKey: "lock",
      formulaId: "alu.hw.lock",
      sourceCabinetId: id,
      name: `Verrou ${i}`,
      qty: 1,
      ref: "lock-alu",
      excel: { sheet: "Quincaillerie", partCode: "LOCK_ALU" },
    },
    {
      kind: "hardware",
      partKey: "hinge",
      formulaId: "alu.hw.hinge",
      sourceCabinetId: id,
      name: `Charnière alu ${i}`,
      qty: 2,
      ref: "hinge-alu",
      excel: { sheet: "Quincaillerie", partCode: "HINGE_ALU" },
    },
  ];

  return lines;
}

export const CUTTING_RULES: CuttingRuleRegistry = {
  "mdf.box.standard": (inst, rules, ctx) =>
    mdfBoxRule(inst, rules, ctx, "standard"),
  "mdf.box.tall": (inst, rules, ctx) => mdfBoxRule(inst, rules, ctx, "tall"),
  "mdf.box.doubleur": (inst, rules, ctx) =>
    mdfBoxRule(inst, rules, ctx, "doubleur"),
  "mdf.corner.l": (inst, rules, ctx) => mdfBoxRule(inst, rules, ctx, "corner"),
  "mdf.corner.blind": (inst, rules, ctx) =>
    mdfBoxRule(inst, rules, ctx, "blind"),
  "mdf.corner.diagonal": (inst, rules, ctx) =>
    mdfBoxRule(inst, rules, ctx, "diagonal"),
  "aluminum.frame.panel": aluminumFrameRule,
  "aluminum.corner.l": aluminumFrameRule,
  "aluminum.corner.blind": aluminumFrameRule,
  "aluminum.box.doubleur": aluminumFrameRule,
};

export function runCuttingRule(
  ruleKey: CuttingRuleKey,
  instance: CabinetInstance,
  ctx: { index: number },
): CuttingLine[] {
  const fn = CUTTING_RULES[ruleKey];
  const rules = getMaterialRules(instance.material);
  return fn(instance, rules, ctx);
}
