type LoginPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = (await searchParams) ?? {};
  const error = firstValue(params.error);
  const next = firstValue(params.next) ?? "/";

  return (
    <main style={{ maxWidth: 420, margin: "8vh auto", padding: "1.25rem" }}>
      <section
        style={{
          border: "1px solid var(--border)",
          borderRadius: "16px",
          padding: "1rem",
          background: "var(--card)",
        }}
      >
        <h1 style={{ marginBottom: "0.5rem" }}>تسجيل الدخول</h1>
        <p className="muted" style={{ marginBottom: "1rem" }}>
          ادخل البريد الإلكتروني وكلمة المرور للوصول إلى التطبيق.
        </p>
        {error === "credentials" && (
          <p style={{ color: "#b91c1c", marginBottom: "0.75rem" }}>
            معلومات الدخول غير صحيحة.
          </p>
        )}
        {error === "config" && (
          <p style={{ color: "#b91c1c", marginBottom: "0.75rem" }}>
            إعدادات المصادقة غير مكتملة في بيئة التشغيل.
          </p>
        )}
        <form method="post" action="/api/auth/login" style={{ display: "grid", gap: "0.75rem" }}>
          <input type="hidden" name="next" value={next} />
          <label>
            <span>البريد الإلكتروني</span>
            <input
              name="email"
              type="email"
              required
              style={{ width: "100%", marginTop: 6, padding: "0.6rem", borderRadius: 10 }}
            />
          </label>
          <label>
            <span>كلمة المرور</span>
            <input
              name="password"
              type="password"
              required
              style={{ width: "100%", marginTop: 6, padding: "0.6rem", borderRadius: 10 }}
            />
          </label>
          <button type="submit" className="btn btn--accent">
            دخول
          </button>
        </form>
      </section>
    </main>
  );
}
