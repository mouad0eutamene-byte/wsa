import { NextResponse } from "next/server";
import { buildServerBackup } from "@/lib/data/backup";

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
    const backup = await buildServerBackup();
    return NextResponse.json(backup);
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}
