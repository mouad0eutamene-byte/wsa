import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  deleteAttendance,
  isValidationError,
  updateAttendance,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    return NextResponse.json(
      await updateAttendance(id, {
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

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    await deleteAttendance(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
