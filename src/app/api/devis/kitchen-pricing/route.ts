import { NextResponse } from "next/server";
import { getPriceSettings, upsertPriceSettings } from "@/lib/devis/repository";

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

/** Compatibility shim → devis_price_settings kitchen fields. */
export async function GET() {
  try {
    const prices = await getPriceSettings();
    if (!prices) return NextResponse.json(null);
    return NextResponse.json({
      id: prices.id,
      bottomPricePerMl: prices.kitchenBottomPrice,
      upperPricePerMl: prices.kitchenTopPrice,
      thirdRowPricePerMl: prices.kitchenDoubleurPrice,
    });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const current = await getPriceSettings();
    const saved = await upsertPriceSettings({
      id: current?.id,
      barPrice: current?.barPrice ?? 1350,
      panelPricePerM2: current?.panelPricePerM2 ?? 4600,
      voletPricePerM2: current?.voletPricePerM2 ?? 4500,
      kitchenBottomPrice: Number(body.bottomPricePerMl ?? current?.kitchenBottomPrice ?? 35000),
      kitchenTopPrice: Number(body.upperPricePerMl ?? current?.kitchenTopPrice ?? 30000),
      kitchenDoubleurPrice: Number(
        body.thirdRowPricePerMl ?? current?.kitchenDoubleurPrice ?? 15000,
      ),
      dimensionUnit: current?.dimensionUnit ?? "m",
    });
    return NextResponse.json({
      id: saved.id,
      bottomPricePerMl: saved.kitchenBottomPrice,
      upperPricePerMl: saved.kitchenTopPrice,
      thirdRowPricePerMl: saved.kitchenDoubleurPrice,
    });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
