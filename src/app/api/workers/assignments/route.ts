import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  createAssignment,
  isValidationError,
  listAssignmentsForProject,
  listAssignmentsForWorker,
  replaceAssignment,
} from "@/lib/workers/repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const workerId = searchParams.get("workerId");
    if (projectId) {
      return NextResponse.json(await listAssignmentsForProject(projectId));
    }
    if (workerId) {
      return NextResponse.json(await listAssignmentsForWorker(workerId));
    }
    return NextResponse.json({ error: "projectId أو workerId مطلوب" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const replace = Boolean(body.replace);
    const input = {
      workerId: body.workerId,
      projectId: body.projectId,
      projectLabel: body.projectLabel,
      agreedPrice: Number(body.agreedPrice),
      status: body.status,
      startDate: body.startDate,
      endDate: body.endDate,
      notes: body.notes,
    };
    if (replace) {
      return NextResponse.json(await replaceAssignment(body.projectId, input));
    }
    return NextResponse.json(await createAssignment(input));
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
