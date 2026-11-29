import { NextResponse } from "next/server";
import { apiErrorMessage, getWorkersDashboard } from "@/lib/workers/repository";

export async function GET() {
  try {
    return NextResponse.json(await getWorkersDashboard());
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 500 });
  }
}
