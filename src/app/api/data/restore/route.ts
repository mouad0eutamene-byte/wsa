import { NextResponse } from "next/server";
import { parseServerBackup } from "@/lib/data/backup-parse";
import { restoreServerBackup } from "@/lib/data/backup";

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
      backup?: unknown;
    };

    if (body.confirm !== "RESTORE") {
      return NextResponse.json(
        { error: 'أرسل confirm: "RESTORE" لتأكيد الاستعادة' },
        { status: 400 },
      );
    }

    if (body.backup === undefined) {
      return NextResponse.json(
        { error: "أرسل ملف النسخة الاحتياطية في backup" },
        { status: 400 },
      );
    }

    const payload = parseServerBackup(body.backup);
    const result = await restoreServerBackup(payload);

    return NextResponse.json({
      ok: true,
      createdAt: payload.createdAt,
      counts: payload.counts,
      ...result,
    });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}
