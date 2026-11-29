import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  createSalaryPeriod,
  getUnpaidCarryPreview,
  isValidationError,
  listSalaryPeriods,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const url = new URL(request.url);
    if (url.searchParams.get("preview") === "carry") {
      return NextResponse.json(await getUnpaidCarryPreview(id));
    }
    return NextResponse.json(await listSalaryPeriods(id));
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    return NextResponse.json(
      await createSalaryPeriod({
        workerId: id,
        month: Number(body.month),
        year: Number(body.year),
        monthlySalarySnapshot:
          body.monthlySalarySnapshot != null
            ? Number(body.monthlySalarySnapshot)
            : undefined,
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
