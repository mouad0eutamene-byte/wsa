import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  deleteAdvance,
  isValidationError,
  updateAdvance,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string; entryId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id, entryId } = await params;
    const body = await request.json();
    return NextResponse.json(
      await updateAdvance(entryId, id, {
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
    await deleteAdvance(entryId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
