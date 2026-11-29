import { NextResponse } from "next/server";
import {
  addAdjustment,
  apiErrorMessage,
  isValidationError,
  listAdjustments,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(await listAdjustments(id));
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    return NextResponse.json(
      await addAdjustment({
        workerId: id,
        salaryPeriodId: body.salaryPeriodId,
        kind: body.kind,
        amount: Number(body.amount),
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
