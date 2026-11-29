import { NextResponse } from "next/server";
import {
  addAdvance,
  apiErrorMessage,
  isValidationError,
  listAdvances,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(await listAdvances(id));
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    return NextResponse.json(
      await addAdvance({
        workerId: id,
        amount: Number(body.amount),
        date: body.date,
        note: body.note,
        salaryPeriodId: body.salaryPeriodId,
        carryOverExcess: Boolean(body.carryOverExcess),
      }),
    );
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
