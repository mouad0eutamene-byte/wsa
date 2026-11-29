"use client";

import { useEffect, useState } from "react";
import { useCompany } from "@/context/CompanyContext";
import type { PlatformCompany } from "@/lib/platform/types";

export function PlatformSettingsPanel() {
  const { company, refresh } = useCompany();
  const [form, setForm] = useState<PlatformCompany>(company);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMessage, setPwdMessage] = useState("");
  const [pwdError, setPwdError] = useState("");

  useEffect(() => {
    setForm(company);
  }, [company]);

  async function saveCompany() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/platform-settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          acronym: form.acronym,
          phone: form.phone,
          address: form.address,
          tagline: form.tagline,
          currency: form.currency,
          logo: form.logo,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(String(json.error ?? "تعذّر الحفظ"));
        return;
      }
      await refresh();
      setMessage("تم حفظ بيانات المنصة");
    } catch {
      setError("تعذّر الحفظ");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    setPwdSaving(true);
    setPwdError("");
    setPwdMessage("");
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwdError(String(json.error ?? "تعذّر تغيير كلمة المرور"));
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdMessage("تم تغيير كلمة المرور بنجاح");
    } catch {
      setPwdError("تعذّر تغيير كلمة المرور");
    } finally {
      setPwdSaving(false);
    }
  }

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">الإعدادات</p>
          <h1 className="page__title">محتوى المنصة</h1>
          <p className="muted" style={{ marginTop: "0.35rem" }}>
            عدّل اسم الشركة والعنوان والهاتف لكل عميل — تظهر في الفواتير والديفي وإيصالات العمال.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => void saveCompany()}
          disabled={saving}
        >
          {saving ? "جاري الحفظ…" : "حفظ المحتوى"}
        </button>
      </header>

      {error ? <p className="devis-form-error">{error}</p> : null}
      {message ? (
        <p className="muted" style={{ color: "var(--ok, #1a7f4b)", marginBottom: "0.75rem" }}>
          {message}
        </p>
      ) : null}

      <section className="panel">
        <div className="panel__head">
          <h2>بيانات الشركة</h2>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>اسم الشركة</span>
            <input
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </label>
          <label className="field">
            <span>الاختصار / الرمز</span>
            <input
              value={form.acronym}
              onChange={(e) => setForm((p) => ({ ...p, acronym: e.target.value }))}
              dir="ltr"
              required
            />
          </label>
          <label className="field">
            <span>الهاتف</span>
            <input
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>العملة</span>
            <input
              value={form.currency}
              onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
            />
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            <span>العنوان</span>
            <input
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="مثال: الجزائر العاصمة، …"
            />
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            <span>الشعار / الوصف</span>
            <input
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
            />
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            <span>مسار الشعار (logo)</span>
            <input
              value={form.logo}
              onChange={(e) => setForm((p) => ({ ...p, logo: e.target.value }))}
              dir="ltr"
              placeholder="/wsa-logo.jpg"
            />
          </label>
        </div>
      </section>

      <section className="panel" style={{ marginTop: "1rem" }}>
        <div className="panel__head">
          <h2>تغيير كلمة مرور المسؤول</h2>
        </div>
        {pwdError ? <p className="devis-form-error">{pwdError}</p> : null}
        {pwdMessage ? (
          <p className="muted" style={{ color: "var(--ok, #1a7f4b)", marginBottom: "0.75rem" }}>
            {pwdMessage}
          </p>
        ) : null}
        <div className="form-grid">
          <label className="field">
            <span>كلمة المرور الحالية</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>كلمة المرور الجديدة</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>تأكيد كلمة المرور</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              dir="ltr"
            />
          </label>
        </div>
        <div style={{ marginTop: "0.85rem" }}>
          <button
            type="button"
            className="btn btn--accent"
            onClick={() => void changePassword()}
            disabled={pwdSaving}
          >
            {pwdSaving ? "جاري الحفظ…" : "تغيير كلمة المرور"}
          </button>
        </div>
      </section>
    </div>
  );
}
