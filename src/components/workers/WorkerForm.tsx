"use client";

import { useEffect, useState, type FormEvent } from "react";
import { WORKER_TYPE_LABELS } from "@/lib/workers/labels";
import type { Worker, WorkerInput, WorkerType } from "@/lib/workers/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: WorkerInput) => Promise<void> | void;
  initial?: Worker | null;
};

const empty: WorkerInput = {
  fullName: "",
  phone: "",
  workerType: "salaried",
  position: "",
  specialty: "",
  monthlySalary: 0,
  isActive: true,
  notes: "",
};

export function WorkerForm({ open, onClose, onSubmit, initial }: Props) {
  const [form, setForm] = useState<WorkerInput>(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        fullName: initial.fullName,
        phone: initial.phone,
        workerType: initial.workerType,
        position: initial.position ?? "",
        specialty: initial.specialty ?? "",
        monthlySalary: initial.monthlySalary ?? 0,
        isActive: initial.isActive,
        notes: initial.notes,
      });
    } else {
      setForm(empty);
    }
    setError("");
  }, [open, initial]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit({
        ...form,
        monthlySalary:
          form.workerType === "salaried" ? Number(form.monthlySalary) || 0 : undefined,
        position: form.workerType === "salaried" ? form.position : undefined,
        specialty: form.workerType === "task" ? form.specialty : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ غير متوقع");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-root" role="dialog" aria-modal="true" aria-labelledby="worker-form-title">
      <button type="button" className="modal-backdrop" aria-label="إغلاق" onClick={onClose} />
      <form className="modal" onSubmit={handleSubmit}>
        <header className="modal__head">
          <h2 id="worker-form-title">{initial ? "تعديل عامل" : "عامل جديد"}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            ×
          </button>
        </header>

        <div className="form-grid">
          <label className="field">
            <span>الاسم الكامل</span>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="مثال: محمد بن علي"
            />
          </label>
          <label className="field">
            <span>الهاتف</span>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="05xxxxxxxx"
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>نوع العامل</span>
            <select
              value={form.workerType}
              disabled={Boolean(initial)}
              onChange={(e) =>
                setForm({ ...form, workerType: e.target.value as WorkerType })
              }
            >
              {(Object.keys(WORKER_TYPE_LABELS) as WorkerType[]).map((t) => (
                <option key={t} value={t}>
                  {WORKER_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>الحالة</span>
            <select
              value={form.isActive ? "active" : "inactive"}
              onChange={(e) =>
                setForm({ ...form, isActive: e.target.value === "active" })
              }
            >
              <option value="active">نشط</option>
              <option value="inactive">غير نشط</option>
            </select>
          </label>

          {form.workerType === "salaried" ? (
            <>
              <label className="field">
                <span>المنصب</span>
                <input
                  value={form.position ?? ""}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  placeholder="مثال: نجّار"
                />
              </label>
              <label className="field">
                <span>الراتب الشهري (دج)</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.monthlySalary ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, monthlySalary: Number(e.target.value) })
                  }
                  dir="ltr"
                />
              </label>
            </>
          ) : (
            <label className="field field--full">
              <span>التخصص</span>
              <input
                value={form.specialty ?? ""}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                placeholder="مثال: تركيب مطابخ"
              />
            </label>
          )}

          <label className="field field--full">
            <span>ملاحظات</span>
            <input
              value={form.notes ?? ""}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>
        </div>

        {error && <p className="text-warn">{error}</p>}

        <footer className="modal__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            إلغاء
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "جاري الحفظ…" : "حفظ"}
          </button>
        </footer>
      </form>
    </div>
  );
}
