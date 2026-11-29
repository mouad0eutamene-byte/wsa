import { NextResponse } from "next/server";
import {
  apiErrorMessage,
  deleteWorker,
  getWorkerProfile,
  isValidationError,
  saveWorker,
  setWorkerActive,
} from "@/lib/workers/repository";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    return NextResponse.json(await getWorkerProfile(id));
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 404 });
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    if (typeof body.isActive === "boolean" && Object.keys(body).length === 1) {
      return NextResponse.json(await setWorkerActive(id, body.isActive));
    }
    return NextResponse.json(await saveWorker({ ...body, id }));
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
    await deleteWorker(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: isValidationError(error) ? 400 : 500 },
    );
  }
}
