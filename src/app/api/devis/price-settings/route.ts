import { NextResponse } from "next/server";
import {
  deleteGlassCategory,
  getPriceSettings,
  listGlassCategories,
  upsertGlassCategory,
  upsertPriceSettings,
} from "@/lib/devis/repository";

function apiError(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export async function GET() {
  try {
    const [prices, glass] = await Promise.all([getPriceSettings(), listGlassCategories()]);
    return NextResponse.json({ prices, glass });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    if (body?.glassCategory) {
      const saved = await upsertGlassCategory(body.glassCategory);
      return NextResponse.json({ glassCategory: saved });
    }
    if (body?.deleteGlassId) {
      await deleteGlassCategory(String(body.deleteGlassId));
      return NextResponse.json({ ok: true });
    }
    const saved = await upsertPriceSettings(body);
    return NextResponse.json({ prices: saved });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
