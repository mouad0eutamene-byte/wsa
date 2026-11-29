import { NextResponse } from "next/server";

import {
  getPlatformCompany,
  upsertPlatformCompany,
} from "@/lib/platform/repository";
import type { PlatformSettingsInput } from "@/lib/platform/types";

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
    const company = await getPlatformCompany();
    return NextResponse.json({ company });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<PlatformSettingsInput>;
    const saved = await upsertPlatformCompany({
      name: String(body.name ?? ""),
      acronym: String(body.acronym ?? ""),
      phone: String(body.phone ?? ""),
      address: String(body.address ?? ""),
      tagline: String(body.tagline ?? ""),
      currency: String(body.currency ?? ""),
      logo: String(body.logo ?? ""),
    });
    return NextResponse.json({ company: saved });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
