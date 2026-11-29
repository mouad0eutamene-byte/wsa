import { NextResponse } from "next/server";

import { getAuthConfig, verifyAdminCredentials } from "@/lib/auth";
import { hashPassword } from "@/lib/platform/password";
import { setPlatformPasswordHash } from "@/lib/platform/repository";

function apiError(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "أدخل كلمة المرور الحالية والجديدة" }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل" },
        { status: 400 },
      );
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "تأكيد كلمة المرور غير مطابق" }, { status: 400 });
    }

    const { email } = getAuthConfig();
    const ok = await verifyAdminCredentials(email, currentPassword);
    if (!ok) {
      return NextResponse.json({ error: "كلمة المرور الحالية غير صحيحة" }, { status: 403 });
    }

    await setPlatformPasswordHash(hashPassword(newPassword));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}
