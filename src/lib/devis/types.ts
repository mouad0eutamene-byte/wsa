export type QuoteStatus = "draft" | "sent" | "approved" | "rejected";
export type QuoteLineKind = "opening" | "kitchen" | "volet" | "manual";
/** Workshop rule: how dimensions are typed/shown. Stored values stay in meters. */
export type DimensionUnit = "m" | "cm";

export interface GlassCategory {
  id: string;
  key: string;
  nameAr: string;
  pricePerM2: number;
}

export interface DevisPriceSettings {
  id: string;
  barPrice: number;
  panelPricePerM2: number;
  voletPricePerM2: number;
  kitchenBottomPrice: number;
  kitchenTopPrice: number;
  kitchenDoubleurPrice: number;
  dimensionUnit: DimensionUnit;
}

export interface OpeningBreakdown {
  productKey?: string;
  productKind?: string;
  widthM?: number;
  heightM?: number;
  widthBars?: number;
  heightBars?: number;
  aluminium?: number;
  areaM2?: number;
  fill?: number;
  fillKind?: "glass" | "panel" | "volet";
  fillLabel?: string;
  fillPricePerM2?: number;
  glassCategoryId?: string;
  barsAlongWidth?: number;
  barsAlongHeight?: number;
  barPrice?: number;
  // kitchen
  bottomM?: number;
  topM?: number;
  doubleurM?: number;
  bottomTotal?: number;
  topTotal?: number;
  doubleurTotal?: number;
  bottomPrice?: number;
  topPrice?: number;
  doubleurPrice?: number;
  // volet
  voletPricePerM2?: number;
}

export interface QuoteLine {
  id: string;
  quoteId: string;
  position: number;
  lineKind: QuoteLineKind;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  widthM?: number;
  heightM?: number;
  openingModelId?: string;
  lengthM?: number;
  breakdown?: OpeningBreakdown & Record<string, number | string | undefined>;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  linkedOrderId?: string;
  clientName: string;
  phone: string;
  address: string;
  status: QuoteStatus;
  notes: string;
  subtotal: number;
  discount: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  lines: QuoteLine[];
}
