import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  deleteAdjustment,
  isValidationError,
  updateAdjustment,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string; entryId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id, entryId } = await params;
    const body = await request.json();
    return NextResponse.json(
      await updateAdjustment(entryId, id, {
        kind: body.kind,
        amount: body.amount != null ? Number(body.amount) : undefined,
        date: body.date,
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
    const { id, entryId } = await params;
    await deleteAdjustment(entryId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
