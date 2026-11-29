export type ProductKind = "window" | "door" | "veranda" | "kitchen" | "volet";

export type CatalogProduct = {
  key: string;
  kind: ProductKind;
  nameAr: string;
  /** Uses glass category pricing */
  usesGlass: boolean;
  /** Uses aluminium panel m² pricing (simple door) */
  usesPanel: boolean;
  /** Uses width×height×volet price */
  usesVolet: boolean;
  /** Kitchen three linear-meter lines */
  usesKitchen: boolean;
  defaultBarsWidth: number;
  defaultBarsHeight: number;
};

export const PRODUCTS: CatalogProduct[] = [
  {
    key: "window_simple",
    kind: "window",
    nameAr: "نافذة بسيطة (ثابتة / فتح)",
    usesGlass: true,
    usesPanel: false,
    usesVolet: false,
    usesKitchen: false,
    defaultBarsWidth: 3,
    defaultBarsHeight: 4,
  },
  {
    key: "window_sliding",
    kind: "window",
    nameAr: "نافذة سحاب (coulissante)",
    usesGlass: true,
    usesPanel: false,
    usesVolet: false,
    usesKitchen: false,
    defaultBarsWidth: 4,
    defaultBarsHeight: 5,
  },
  {
    key: "door_simple",
    kind: "door",
    nameAr: "باب بسيط (لوح ألمنيوم)",
    usesGlass: false,
    usesPanel: true,
    usesVolet: false,
    usesKitchen: false,
    defaultBarsWidth: 4,
    defaultBarsHeight: 4,
  },
  {
    key: "door_glass",
    kind: "door",
    nameAr: "باب مع زجاج",
    usesGlass: true,
    usesPanel: false,
    usesVolet: false,
    usesKitchen: false,
    defaultBarsWidth: 4,
    defaultBarsHeight: 4,
  },
  {
    key: "veranda",
    kind: "veranda",
    nameAr: "فيراندا",
    usesGlass: true,
    usesPanel: false,
    usesVolet: false,
    usesKitchen: false,
    defaultBarsWidth: 5,
    defaultBarsHeight: 5,
  },
  {
    key: "kitchen",
    kind: "kitchen",
    nameAr: "مطبخ",
    usesGlass: false,
    usesPanel: false,
    usesVolet: false,
    usesKitchen: true,
    defaultBarsWidth: 0,
    defaultBarsHeight: 0,
  },
  {
    key: "volet",
    kind: "volet",
    nameAr: "ستار (Volet)",
    usesGlass: false,
    usesPanel: false,
    usesVolet: true,
    usesKitchen: false,
    defaultBarsWidth: 0,
    defaultBarsHeight: 0,
  },
];

export function productByKey(key: string): CatalogProduct | undefined {
  return PRODUCTS.find((p) => p.key === key);
}

export const PRODUCT_KIND_LABELS: Record<ProductKind, string> = {
  window: "نوافذ",
  door: "أبواب",
  veranda: "فيراندا",
  kitchen: "مطبخ",
  volet: "ستار",
};
