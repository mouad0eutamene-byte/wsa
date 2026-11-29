import { NextResponse } from "next/server";
import {
  addPayment,
  apiErrorMessage,
  isValidationError,
  listPayments,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(await listPayments(id));
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    return NextResponse.json(
      await addPayment({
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
