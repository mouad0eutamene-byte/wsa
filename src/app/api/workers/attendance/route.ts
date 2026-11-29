import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  bulkMarkAttendancePresent,
  getAttendanceDayBoard,
  isValidationError,
  listAttendanceForProject,
  upsertAttendance,
} from "@/lib/workers/repository";
import { todayISO } from "@/lib/format";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? todayISO();
    const projectId = searchParams.get("projectId");

    if (projectId) {
      const limit = Number(searchParams.get("limit") ?? "40");
      return NextResponse.json(
        await listAttendanceForProject(projectId, {
          limit: Number.isFinite(limit) ? limit : 40,
        }),
      );
    }

    return NextResponse.json(await getAttendanceDayBoard(date));
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body?.action === "mark_all_present") {
      const workDate = String(body.workDate ?? todayISO());
      const workerIds = Array.isArray(body.workerIds)
        ? body.workerIds.map(String)
        : undefined;
      return NextResponse.json(
        await bulkMarkAttendancePresent(workDate, workerIds),
      );
    }

    return NextResponse.json(
      await upsertAttendance({
        workerId: String(body.workerId),
        workDate: String(body.workDate),
        status: body.status,
        projectId: body.projectId,
        projectLabel: body.projectLabel,
        note: body.note,
      }),
    );
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
