/**
 * Phase 6 extension points (colonne, sink/cooker/marble, quote, 3D).
 * Not wired in the designer yet — types live on KitchenLayoutV2.
 */

import type {
  KitchenAppliance,
  KitchenCountertop,
  KitchenLayoutV2,
} from "./types";

export type QuoteLine = {
  id: string;
  label: string;
  qty: number;
  unitPrice: number;
};

export type KitchenQuote = {
  currency: string;
  lines: QuoteLine[];
  total: number;
};

/** Reserved: insert floor-to-ceiling colonne interrupting bas/haut. */
export function canPlaceColonne(_layout: KitchenLayoutV2): boolean {
  return false;
}

/** Reserved: appliance placement on bas run. */
export function createApplianceStub(
  kind: KitchenAppliance["kind"],
  wallId: string,
): KitchenAppliance {
  return {
    id: `appliance-${kind}`,
    kind,
    wallId,
    offsetAlongWallM: 0,
    widthM: kind === "sink" ? 0.8 : 0.6,
    depthM: 0.55,
  };
}

export function defaultCountertop(): KitchenCountertop {
  return {
    thicknessM: 0.03,
    overhangM: 0.03,
    materialLabel: "Marbre / plan de travail",
  };
}

/** Reserved: pricing from layout + débitage. */
export function estimateQuoteStub(_layout: KitchenLayoutV2): KitchenQuote {
  return { currency: "DZD", lines: [], total: 0 };
}
