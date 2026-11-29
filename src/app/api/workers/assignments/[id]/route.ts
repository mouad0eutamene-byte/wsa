import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  isValidationError,
  updateAssignment,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    return NextResponse.json(
      await updateAssignment(id, {
        status: body.status,
        startDate: body.startDate,
        endDate: body.endDate,
        notes: body.notes,
        projectLabel: body.projectLabel,
      }),
    );
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
