/** Fiche de débit types (panels / profiles / hardware). */

import type { SystemType } from "./kitchen";

export type DebitageEdge = {
  L1: boolean;
  L2: boolean;
  W1: boolean;
  W2: boolean;
};

export type DebitagePanel = {
  name: string;
  qty: number;
  length_mm: number;
  width_mm: number;
  thickness_mm: number;
  material: string;
  chant: string;
  edge: DebitageEdge;
};

export type DebitageProfile = {
  name: string;
  qty: number;
  length_mm: number;
  profile: string;
  material: string;
};

export type DebitageHardware = {
  name: string;
  qty: number;
  ref: string;
};

export type DebitageSheet = {
  version: number;
  jobId: string;
  system_type: SystemType | string;
  unit: "mm";
  summary: {
    panelCount: number;
    profileCount: number;
    hardwareLines: number;
    cabinetCount: number;
    length_m: number;
    counterHeight_m: number;
  };
  panels: DebitagePanel[];
  profiles: DebitageProfile[];
  hardware: DebitageHardware[];
};

export function debitageToCsv(sheet: DebitageSheet): string {
  const lines: string[] = [];
  lines.push("type,name,qty,length_mm,width_mm,thickness_mm,material,chant_or_profile,ref");
  for (const p of sheet.panels) {
    lines.push(
      [
        "panel",
        csvEscape(p.name),
        p.qty,
        p.length_mm,
        p.width_mm,
        p.thickness_mm,
        csvEscape(p.material),
        csvEscape(p.chant),
        "",
      ].join(","),
    );
  }
  for (const p of sheet.profiles) {
    lines.push(
      [
        "profile",
        csvEscape(p.name),
        p.qty,
        p.length_mm,
        "",
        "",
        csvEscape(p.material),
        csvEscape(p.profile),
        "",
      ].join(","),
    );
  }
  for (const h of sheet.hardware) {
    lines.push(
      [
        "hardware",
        csvEscape(h.name),
        h.qty,
        "",
        "",
        "",
        "",
        "",
        csvEscape(h.ref),
      ].join(","),
    );
  }
  return lines.join("\n");
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
