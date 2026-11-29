"use client";

import { useState, type FormEvent } from "react";
import { useCompany } from "@/context/CompanyContext";
import { BrandLogo } from "./BrandLogo";

type Props = {
  next: string;
  error?: string;
};

type Mode = "login" | "reset";

export function LoginForm({ next, error }: Props) {
  const { company } = useCompany();
  const [mode, setMode] = useState<Mode>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [email, setEmail] = useState("");
  const [recovery, setRecovery] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState("");

  function onLoginSubmit(_e: FormEvent<HTMLFormElement>) {
    setSubmitting(true);
  }

  async function onResetSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setResetError("");
    setResetSuccess("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          recovery,
          newPassword,
          confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResetError(String(json.error ?? "تعذّر إعادة التعيين"));
        return;
      }
      setRecovery("");
      setNewPassword("");
      setConfirmPassword("");
      setResetSuccess("تم تعيين كلمة المرور الجديدة. يمكنك تسجيل الدخول الآن.");
      setMode("login");
    } catch {
      setResetError("تعذّر إعادة التعيين");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login">
      <div className="login__glow login__glow--steel" aria-hidden />
      <div className="login__glow login__glow--brass" aria-hidden />

      <section className="login__card">
        <header className="login__brand">
          <BrandLogo size="md" className="login__logo" />
          <p className="login__acronym">{company.acronym}</p>
          <h1 className="login__title">
            {mode === "login" ? "تسجيل الدخول" : "إعادة تعيين كلمة المرور"}
          </h1>
          <p className="login__subtitle muted">
            {mode === "login"
              ? "ادخل البريد الإلكتروني وكلمة المرور للوصول إلى إدارة الورشة."
              : "أدخل البريد ورمز الاستعادة (أو كلمة المرور الحالية) ثم كلمة المرور الجديدة."}
          </p>
        </header>

        {mode === "login" && error === "credentials" && (
          <p className="login__error" role="alert">
            معلومات الدخول غير صحيحة. تحقق من البريد وكلمة المرور.
          </p>
        )}
        {mode === "login" && error === "config" && (
          <p className="login__error" role="alert">
            إعدادات المصادقة غير مكتملة في بيئة التشغيل.
          </p>
        )}
        {resetSuccess && mode === "login" && (
          <p className="login__success" role="status">
            {resetSuccess}
          </p>
        )}
        {mode === "reset" && resetError && (
          <p className="login__error" role="alert">
            {resetError}
          </p>
        )}

        {mode === "login" ? (
          <form
            method="post"
            action="/api/auth/login"
            className="login__form"
            onSubmit={onLoginSubmit}
          >
            <input type="hidden" name="next" value={next} />

            <label className="login__field">
              <span>البريد الإلكتروني</span>
              <input
                name="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                required
                autoFocus
                placeholder="name@example.com"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="login__field">
              <span>كلمة المرور</span>
              <div className="login__password">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  dir="ltr"
                />
                <button
                  type="button"
                  className="login__toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                >
                  {showPassword ? "إخفاء" : "إظهار"}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="btn btn--accent btn--block login__submit"
              disabled={submitting}
            >
              {submitting ? "جاري الدخول…" : "دخول"}
            </button>

            <button
              type="button"
              className="login__reset-link"
              onClick={() => {
                setMode("reset");
                setSubmitting(false);
                setResetError("");
              }}
            >
              نسيت كلمة المرور؟ إعادة التعيين
            </button>
          </form>
        ) : (
          <form className="login__form" onSubmit={(e) => void onResetSubmit(e)}>
            <label className="login__field">
              <span>البريد الإلكتروني</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="username"
                required
                autoFocus
                placeholder="name@example.com"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="login__field">
              <span>رمز الاستعادة / كلمة المرور الحالية</span>
              <div className="login__password">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="off"
                  required
                  placeholder="••••••••"
                  dir="ltr"
                  value={recovery}
                  onChange={(e) => setRecovery(e.target.value)}
                />
                <button
                  type="button"
                  className="login__toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "إخفاء" : "إظهار"}
                >
                  {showPassword ? "إخفاء" : "إظهار"}
                </button>
              </div>
            </label>

            <label className="login__field">
              <span>كلمة المرور الجديدة</span>
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="••••••••"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>

            <label className="login__field">
              <span>تأكيد كلمة المرور</span>
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="••••••••"
                dir="ltr"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>

            <button
              type="submit"
              className="btn btn--accent btn--block login__submit"
              disabled={submitting}
            >
              {submitting ? "جاري الحفظ…" : "تعيين كلمة المرور"}
            </button>

            <button
              type="button"
              className="login__reset-link"
              onClick={() => {
                setMode("login");
                setSubmitting(false);
                setResetError("");
              }}
            >
              العودة لتسجيل الدخول
            </button>
          </form>
        )}

        <footer className="login__foot">
          <p className="muted">{company.name}</p>
          {company.address ? <p className="muted">{company.address}</p> : null}
          <a className="login__phone" href={`tel:${company.phone}`}>
            {company.phone}
          </a>
        </footer>
      </section>
    </div>
  );
}
