import { NextResponse } from "next/server";

export async function PUT() {
  return NextResponse.json(
    { error: "استخدم /devis/settings لإدارة الأسعار. الكتالوج ثابت في التطبيق." },
    { status: 410 },
  );
}

export async function DELETE() {
  return NextResponse.json(
    { error: "استخدم /devis/settings لإدارة الأسعار. الكتالوج ثابت في التطبيق." },
    { status: 410 },
  );
}
