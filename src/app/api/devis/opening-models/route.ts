import { NextResponse } from "next/server";

/** Catalog is now static in app code — kept for backward compatibility. */
export async function GET() {
  return NextResponse.json([]);
}

export async function POST() {
  return NextResponse.json(
    { error: "استخدم /devis/settings لإدارة الأسعار. الكتالوج ثابت في التطبيق." },
    { status: 410 },
  );
}
