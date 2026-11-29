"use client";

import { useEffect, useRef, useState } from "react";
import { useCompany } from "@/context/CompanyContext";
import { useApp } from "@/context/AppContext";
import type { AppData } from "@/lib/types";
import type { PlatformCompany } from "@/lib/platform/types";

function isAppData(value: unknown): value is AppData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return Array.isArray(data.orders);
}

export function PlatformSettingsPanel() {
  const { company, refresh } = useCompany();
  const { clearAllOrders, getOrdersBackup, orders, restoreOrdersBackup } =
    useApp();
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

  const [backingUp, setBackingUp] = useState(false);
  const [backupMessage, setBackupMessage] = useState("");
  const [backupError, setBackupError] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [restoreConfirmText, setRestoreConfirmText] = useState("");
  const restoreFileRef = useRef<HTMLInputElement>(null);
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetConfirmText, setResetConfirmText] = useState("");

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

  async function downloadBackup() {
    setBackingUp(true);
    setBackupError("");
    setBackupMessage("");
    try {
      const res = await fetch("/api/data/backup");
      const server = await res.json();
      if (!res.ok) {
        setBackupError(String(server.error ?? "تعذّر إنشاء النسخة الاحتياطية"));
        return;
      }

      const payload = {
        version: 1,
        kind: "asa-full-backup",
        createdAt: new Date().toISOString(),
        clients: getOrdersBackup(),
        server,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const a = document.createElement("a");
      a.href = url;
      a.download = `asa-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const orderCount = orders.length;
      const serverTotal = Object.values(server.counts as Record<string, number>).reduce(
        (sum, n) => sum + n,
        0,
      );
      setBackupMessage(
        `تم تنزيل النسخة الاحتياطية (${orderCount} طلب عميل + ${serverTotal} سجل في قاعدة البيانات)`,
      );
    } catch {
      setBackupError("تعذّر إنشاء النسخة الاحتياطية");
    } finally {
      setBackingUp(false);
    }
  }

  async function restoreFromFile(file: File) {
    if (restoreConfirmText.trim() !== "RESTORE") {
      setRestoreError("اكتب RESTORE للتأكيد");
      return;
    }

    setRestoring(true);
    setRestoreError("");
    setRestoreMessage("");
    setBackupError("");
    setBackupMessage("");

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== "object") {
        setRestoreError("ملف JSON غير صالح");
        return;
      }

      const raw = parsed as Record<string, unknown>;
      const kind = raw.kind;
      if (kind !== "asa-full-backup" && kind !== "asa-server-backup") {
        setRestoreError(
          "الملف ليس نسخة احتياطية معروفة (asa-full-backup / asa-server-backup)",
        );
        return;
      }

      const ok = window.confirm(
        "هل أنت متأكد؟ سيتم استبدال بيانات القاعدة الحالية بمحتوى النسخة الاحتياطية.",
      );
      if (!ok) return;

      const res = await fetch("/api/data/restore", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: "RESTORE", backup: parsed }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRestoreError(String(json.error ?? "تعذّرت الاستعادة"));
        return;
      }

      if (kind === "asa-full-backup" && isAppData(raw.clients)) {
        restoreOrdersBackup(raw.clients);
      }

      await refresh();
      setRestoreConfirmText("");
      if (restoreFileRef.current) restoreFileRef.current.value = "";

      const inserted = (json.inserted ?? {}) as Record<string, number>;
      const serverTotal = Object.values(inserted).reduce((sum, n) => sum + n, 0);
      const clientNote =
        kind === "asa-full-backup" && isAppData(raw.clients)
          ? ` + ${raw.clients.orders.length} طلب عميل محلي`
          : "";
      setRestoreMessage(
        `تمت استعادة النسخة الاحتياطية (${serverTotal} سجل في القاعدة${clientNote})`,
      );
    } catch {
      setRestoreError("تعذّر قراءة الملف أو استعادته");
    } finally {
      setRestoring(false);
    }
  }

  async function resetAllData() {
    if (resetConfirmText.trim() !== "RESET") {
      setResetError('اكتب RESET للتأكيد');
      return;
    }
    const ok = window.confirm(
      "هل أنت متأكد؟ سيتم مسح كل العملاء والعمال والديفي ونقاط الحضور. بيانات الشركة وأسعار الديفي تبقى.",
    );
    if (!ok) return;

    setResetting(true);
    setResetError("");
    setResetMessage("");
    try {
      const res = await fetch("/api/data/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: "RESET" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResetError(String(json.error ?? "تعذّر المسح"));
        return;
      }
      clearAllOrders();
      setResetConfirmText("");
      setResetMessage("تم مسح كل البيانات التشغيلية. يمكنك البدء من جديد.");
    } catch {
      setResetError("تعذّر المسح");
    } finally {
      setResetting(false);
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

      <section className="panel" style={{ marginTop: "1rem" }}>
        <div className="panel__head">
          <h2>نسخة احتياطية ومسح البيانات</h2>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          نزّل نسخة كاملة إلى جهازك (عملاء + عمال + ديفي)، أو ارفع نسخة سابقة لاستعادتها.
          للبدء من صفر لعميل جديد يمكنك مسح البيانات التشغيلية — تبقى بيانات الشركة وأسعار الديفي
          عند المسح فقط.
        </p>

        {backupError ? <p className="devis-form-error">{backupError}</p> : null}
        {backupMessage ? (
          <p className="muted" style={{ color: "var(--ok, #1a7f4b)", marginBottom: "0.75rem" }}>
            {backupMessage}
          </p>
        ) : null}

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", marginBottom: "1.1rem" }}>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void downloadBackup()}
            disabled={backingUp || restoring}
          >
            {backingUp ? "جاري التحضير…" : "تنزيل نسخة احتياطية إلى الجهاز"}
          </button>
        </div>

        {restoreError ? <p className="devis-form-error">{restoreError}</p> : null}
        {restoreMessage ? (
          <p className="muted" style={{ color: "var(--ok, #1a7f4b)", marginBottom: "0.75rem" }}>
            {restoreMessage}
          </p>
        ) : null}

        <label className="field" style={{ maxWidth: "16rem" }}>
          <span>للتأكيد اكتب RESTORE</span>
          <input
            value={restoreConfirmText}
            onChange={(e) => setRestoreConfirmText(e.target.value)}
            placeholder="RESTORE"
            dir="ltr"
            autoComplete="off"
          />
        </label>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.6rem",
            marginTop: "0.85rem",
            marginBottom: "1.25rem",
            alignItems: "center",
          }}
        >
          <input
            ref={restoreFileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void restoreFromFile(file);
            }}
          />
          <button
            type="button"
            className="btn btn--accent"
            disabled={restoring || restoreConfirmText.trim() !== "RESTORE"}
            onClick={() => restoreFileRef.current?.click()}
          >
            {restoring ? "جاري الاستعادة…" : "رفع نسخة احتياطية JSON"}
          </button>
          <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
            يستبدل بيانات القاعدة الحالية بالكامل
          </p>
        </div>

        {resetError ? <p className="devis-form-error">{resetError}</p> : null}
        {resetMessage ? (
          <p className="muted" style={{ color: "var(--ok, #1a7f4b)", marginBottom: "0.75rem" }}>
            {resetMessage}
          </p>
        ) : null}

        <label className="field" style={{ maxWidth: "16rem" }}>
          <span>للتأكيد اكتب RESET</span>
          <input
            value={resetConfirmText}
            onChange={(e) => setResetConfirmText(e.target.value)}
            placeholder="RESET"
            dir="ltr"
            autoComplete="off"
          />
        </label>
        <div style={{ marginTop: "0.85rem" }}>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => void resetAllData()}
            disabled={resetting || resetConfirmText.trim() !== "RESET"}
          >
            {resetting ? "جاري المسح…" : "مسح كل البيانات"}
          </button>
        </div>
      </section>
    </div>
  );
}
