import { NextResponse } from "next/server";
import { resetOperationalData } from "@/lib/data/backup";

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

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      confirm?: string;
    };
    if (body.confirm !== "RESET") {
      return NextResponse.json(
        { error: "أرسل confirm: \"RESET\" لتأكيد المسح" },
        { status: 400 },
      );
    }

    const deleted = await resetOperationalData();
    return NextResponse.json({
      ok: true,
      deleted,
      kept: [
        "platform_settings",
        "devis_price_settings",
        "opening_models",
        "kitchen_pricing",
        "glass_categories",
      ],
    });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}
