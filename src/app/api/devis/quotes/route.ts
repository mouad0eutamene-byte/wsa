import { NextResponse } from "next/server";
import { listQuotes, saveQuote } from "@/lib/devis/repository";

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
    return NextResponse.json(await listQuotes());
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    return NextResponse.json(await saveQuote(body));
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
