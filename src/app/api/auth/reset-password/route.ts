import { NextResponse } from "next/server";

import { canResetAdminPassword, getAuthConfig } from "@/lib/auth";
import { hashPassword } from "@/lib/platform/password";
import { setPlatformPasswordHash } from "@/lib/platform/repository";

function apiError(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

export async function POST(request: Request) {
  try {
    getAuthConfig();
  } catch {
    return NextResponse.json({ error: "إعدادات المصادقة غير مكتملة" }, { status: 500 });
  }

  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim();
    const recovery = String(body.recovery ?? "");
    const newPassword = String(body.newPassword ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");

    if (!email || !recovery || !newPassword) {
      return NextResponse.json(
        { error: "أدخل البريد ورمز الاستعادة وكلمة المرور الجديدة" },
        { status: 400 },
      );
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

    const ok = await canResetAdminPassword(email, recovery);
    if (!ok) {
      return NextResponse.json(
        { error: "البريد أو رمز الاستعادة غير صحيح" },
        { status: 403 },
      );
    }

    await setPlatformPasswordHash(hashPassword(newPassword));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 500 });
  }
}
