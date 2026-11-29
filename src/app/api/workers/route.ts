import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  isValidationError,
  listWorkersWithBalances,
  saveWorker,
} from "@/lib/workers/repository";
import type { WorkerType } from "@/lib/workers/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workerType = (searchParams.get("type") as WorkerType | "all" | null) ?? "all";
    const active = (searchParams.get("active") as "all" | "active" | "inactive" | null) ?? "all";
    return NextResponse.json(
      await listWorkersWithBalances({ workerType, active }),
    );
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    return NextResponse.json(await saveWorker(body));
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
