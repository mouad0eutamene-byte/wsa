import { supabaseServer } from "@/lib/supabase/server";
import type {
  DimensionUnit,
  DevisPriceSettings,
  GlassCategory,
  Quote,
  QuoteLine,
  QuoteStatus,
} from "./types";

type PriceSettingsRow = {
  id: string;
  bar_price: number | string;
  panel_price_per_m2: number | string;
  volet_price_per_m2: number | string;
  kitchen_bottom_price: number | string;
  kitchen_top_price: number | string;
  kitchen_doubleur_price: number | string;
  dimension_unit?: string | null;
};

type GlassCategoryRow = {
  id: string;
  key: string;
  name_ar: string;
  price_per_m2: number | string;
};

type QuoteLineRow = {
  id: string;
  quote_id: string;
  position: number;
  line_kind: string;
  description: string;
  quantity: number | string;
  unit_price: number | string;
  line_total: number | string;
  width_m: number | string | null;
  height_m: number | string | null;
  opening_model_id: string | null;
  length_m: number | string | null;
  breakdown: Record<string, number | string> | null;
};

type QuoteRow = {
  id: string;
  quote_number: string;
  linked_order_id: string;
  client_name: string;
  phone: string;
  address: string;
  status: QuoteStatus;
  notes: string;
  subtotal: number | string;
  discount: number | string;
  total: number | string;
  created_at: string;
  updated_at: string;
};

function must<T>(value: T | null, message: string): T {
  if (value == null) throw new Error(message);
  return value;
}

function mapDimensionUnit(value: string | null | undefined): DimensionUnit {
  return value === "cm" ? "cm" : "m";
}

function mapPrices(row: PriceSettingsRow): DevisPriceSettings {
  return {
    id: row.id,
    barPrice: Number(row.bar_price),
    panelPricePerM2: Number(row.panel_price_per_m2),
    voletPricePerM2: Number(row.volet_price_per_m2),
    kitchenBottomPrice: Number(row.kitchen_bottom_price),
    kitchenTopPrice: Number(row.kitchen_top_price),
    kitchenDoubleurPrice: Number(row.kitchen_doubleur_price),
    dimensionUnit: mapDimensionUnit(row.dimension_unit),
  };
}

function mapGlass(row: GlassCategoryRow): GlassCategory {
  return {
    id: row.id,
    key: row.key,
    nameAr: row.name_ar,
    pricePerM2: Number(row.price_per_m2),
  };
}

function mapLineKind(kind: string): QuoteLine["lineKind"] {
  if (kind === "kitchen_row") return "kitchen";
  if (kind === "opening" || kind === "kitchen" || kind === "volet" || kind === "manual") {
    return kind;
  }
  return "manual";
}

function mapLine(row: QuoteLineRow): QuoteLine {
  return {
    id: row.id,
    quoteId: row.quote_id,
    position: row.position,
    lineKind: mapLineKind(row.line_kind),
    description: row.description,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    lineTotal: Number(row.line_total),
    widthM: row.width_m == null ? undefined : Number(row.width_m),
    heightM: row.height_m == null ? undefined : Number(row.height_m),
    openingModelId: row.opening_model_id ?? undefined,
    lengthM: row.length_m == null ? undefined : Number(row.length_m),
    breakdown: row.breakdown ?? {},
  };
}

function mapQuote(row: QuoteRow, lines: QuoteLine[]): Quote {
  return {
    id: row.id,
    quoteNumber: row.quote_number,
    linkedOrderId: row.linked_order_id || undefined,
    clientName: row.client_name,
    phone: row.phone,
    address: row.address,
    status: row.status,
    notes: row.notes,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    total: Number(row.total),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lines,
  };
}

export async function getPriceSettings() {
  const db = supabaseServer();
  const { data, error } = await db.from("devis_price_settings").select("*").limit(1).maybeSingle();
  if (error) throw error;
  return data ? mapPrices(data) : null;
}

export async function upsertPriceSettings(
  input: Omit<DevisPriceSettings, "id"> & { id?: string },
) {
  const db = supabaseServer();
  const base = {
    id: input.id,
    bar_price: input.barPrice,
    panel_price_per_m2: input.panelPricePerM2,
    volet_price_per_m2: input.voletPricePerM2,
    kitchen_bottom_price: input.kitchenBottomPrice,
    kitchen_top_price: input.kitchenTopPrice,
    kitchen_doubleur_price: input.kitchenDoubleurPrice,
    updated_at: new Date().toISOString(),
  };
  const withUnit = {
    ...base,
    dimension_unit: mapDimensionUnit(input.dimensionUnit),
  };
  let { data, error } = await db.from("devis_price_settings").upsert(withUnit).select("*").single();
  // Before migrate_devis_dimension_unit.sql is applied, retry without the new column.
  if (error && /dimension_unit/i.test(error.message)) {
    ({ data, error } = await db.from("devis_price_settings").upsert(base).select("*").single());
  }
  if (error) throw error;
  const mapped = mapPrices(must(data, "Failed to save price settings"));
  return {
    ...mapped,
    dimensionUnit: mapDimensionUnit(input.dimensionUnit ?? mapped.dimensionUnit),
  };
}

export async function listGlassCategories() {
  const db = supabaseServer();
  const { data, error } = await db
    .from("glass_categories")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapGlass);
}

export async function upsertGlassCategory(
  input: Omit<GlassCategory, "id"> & { id?: string; sortOrder?: number },
) {
  const db = supabaseServer();
  const payload = {
    id: input.id,
    key: input.key,
    name_ar: input.nameAr,
    price_per_m2: input.pricePerM2,
    sort_order: input.sortOrder ?? 0,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await db.from("glass_categories").upsert(payload).select("*").single();
  if (error) throw error;
  return mapGlass(must(data, "Failed to save glass category"));
}

export async function deleteGlassCategory(id: string) {
  const db = supabaseServer();
  const { error } = await db.from("glass_categories").delete().eq("id", id);
  if (error) throw error;
}

async function linesForQuote(quoteId: string) {
  const db = supabaseServer();
  const { data, error } = await db
    .from("quote_lines")
    .select("*")
    .eq("quote_id", quoteId)
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapLine);
}

export async function listQuotes() {
  const db = supabaseServer();
  const { data, error } = await db
    .from("quotes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = data ?? [];
  const result: Quote[] = [];
  for (const row of rows) {
    const lines = await linesForQuote(row.id);
    result.push(mapQuote(row, lines));
  }
  return result;
}

export async function getQuote(id: string) {
  const db = supabaseServer();
  const { data, error } = await db.from("quotes").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const lines = await linesForQuote(id);
  return mapQuote(data, lines);
}

export async function saveQuote(input: {
  id?: string;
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
  lines: Omit<QuoteLine, "id" | "quoteId">[];
}) {
  const db = supabaseServer();
  const now = new Date().toISOString();
  const quotePayload = {
    id: input.id,
    quote_number: input.quoteNumber,
    linked_order_id: input.linkedOrderId ?? "",
    client_name: input.clientName,
    phone: input.phone,
    address: input.address,
    status: input.status,
    notes: input.notes,
    subtotal: input.subtotal,
    discount: input.discount,
    total: input.total,
    updated_at: now,
  };
  const { data, error } = await db.from("quotes").upsert(quotePayload).select("*").single();
  if (error) throw error;
  const quote = must(data, "Failed to save quote");
  const quoteId = quote.id as string;

  const { error: deleteError } = await db.from("quote_lines").delete().eq("quote_id", quoteId);
  if (deleteError) throw deleteError;

  const linePayload = input.lines.map((line) => ({
    quote_id: quoteId,
    position: line.position,
    line_kind: line.lineKind,
    description: line.description,
    quantity: line.quantity,
    unit_price: line.unitPrice,
    line_total: line.lineTotal,
    width_m: line.widthM ?? null,
    height_m: line.heightM ?? null,
    opening_model_id: line.openingModelId ?? null,
    kitchen_row_type: null,
    length_m: line.lengthM ?? null,
    breakdown: line.breakdown ?? {},
    updated_at: now,
  }));
  if (linePayload.length > 0) {
    const { error: linesError } = await db.from("quote_lines").insert(linePayload);
    if (linesError) throw linesError;
  }
  const lines = await linesForQuote(quoteId);
  return mapQuote(quote, lines);
}

export async function deleteQuote(id: string) {
  const db = supabaseServer();
  const { error } = await db.from("quotes").delete().eq("id", id);
  if (error) throw error;
}
