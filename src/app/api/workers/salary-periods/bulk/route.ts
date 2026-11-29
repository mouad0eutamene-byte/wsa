import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  bulkCreateSalaryPeriods,
  isValidationError,
} from "@/lib/workers/repository";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    return NextResponse.json(
      await bulkCreateSalaryPeriods({
        month: Number(body.month),
        year: Number(body.year),
        carryOverUnpaid: Boolean(body.carryOverUnpaid),
      }),
    );
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
