import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  getWorkerAttendanceMonthSummary,
  isValidationError,
  listAttendanceForWorker,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from") ?? undefined;
    const to = searchParams.get("to") ?? undefined;
    const limitRaw = searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : undefined;
    const month = searchParams.get("month");
    const year = searchParams.get("year");

    if (month && year) {
      const summary = await getWorkerAttendanceMonthSummary(
        id,
        Number(month),
        Number(year),
      );
      const records = await listAttendanceForWorker(id, {
        from: `${year}-${String(Number(month)).padStart(2, "0")}-01`,
        to: `${year}-${String(Number(month)).padStart(2, "0")}-${String(
          new Date(Number(year), Number(month), 0).getDate(),
        ).padStart(2, "0")}`,
      });
      return NextResponse.json({ summary, records });
    }

    return NextResponse.json(
      await listAttendanceForWorker(id, {
        from,
        to,
        limit: Number.isFinite(limit) ? limit : 31,
      }),
    );
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
