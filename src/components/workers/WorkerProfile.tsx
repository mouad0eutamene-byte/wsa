"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDA, formatDate, todayISO } from "@/lib/format";
import { workersFetch } from "@/lib/workers/api";
import { defaultDateForPeriod, isPeriodSettled } from "@/lib/workers/calculations";
import {
  ADJUSTMENT_KIND_LABELS,
  ASSIGNMENT_STATUS_LABELS,
  formatSalaryPeriodLabel,
  MONTH_LABELS,
  SALARY_STATUS_LABELS,
  WORKER_TYPE_LABELS,
} from "@/lib/workers/labels";
import { openPayrollReceipt, openWorkerStatement } from "@/lib/workers/receipt";
import type {
  SalaryAdjustment,
  SalaryAdjustmentKind,
  SalaryPeriod,
  TaskWorkerBalance,
  Worker,
  WorkerAdvance,
  WorkerInput,
  WorkerPayment,
  WorkerProjectAssignment,
} from "@/lib/workers/types";
import { WorkerForm } from "./WorkerForm";

type ProfilePayload = {
  worker: Worker;
  periods: SalaryPeriod[];
  advances: WorkerAdvance[];
  payments: WorkerPayment[];
  adjustments: SalaryAdjustment[];
  assignments: WorkerProjectAssignment[];
  balance: {
    totalAdvances: number;
    totalPayments: number;
    remainingBalance: number;
  };
  taskBalance: TaskWorkerBalance | null;
};

type EditTarget =
  | { type: "advance"; row: WorkerAdvance }
  | { type: "payment"; row: WorkerPayment }
  | { type: "adjustment"; row: SalaryAdjustment };

export function WorkerProfile({ id }: { id: string }) {
  const router = useRouter();
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [editOpen, setEditOpen] = useState(false);

  const [periodMonth, setPeriodMonth] = useState(new Date().getMonth() + 1);
  const [periodYear, setPeriodYear] = useState(new Date().getFullYear());
  const [selectedPeriodId, setSelectedPeriodId] = useState("");

  const [advanceAmount, setAdvanceAmount] = useState("");
  const [advanceNote, setAdvanceNote] = useState("");
  const [advanceDate, setAdvanceDate] = useState(todayISO());
  const [advanceCarry, setAdvanceCarry] = useState(false);

  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payDate, setPayDate] = useState(todayISO());
  const [payCarry, setPayCarry] = useState(false);

  const [adjKind, setAdjKind] = useState<SalaryAdjustmentKind>("bonus");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjNote, setAdjNote] = useState("");
  const [adjDate, setAdjDate] = useState(todayISO());
  const [adjOpen, setAdjOpen] = useState(false);

  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editKind, setEditKind] = useState<SalaryAdjustmentKind>("bonus");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 4200);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const profile = await workersFetch<ProfilePayload>(`/api/workers/${id}`);
      setData({
        ...profile,
        adjustments: profile.adjustments ?? [],
      });
      setSelectedPeriodId((current) => {
        if (current && profile.periods.some((p) => p.id === current)) return current;
        return profile.periods[0]?.id ?? "";
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر التحميل");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedPeriod = useMemo(
    () => data?.periods.find((p) => p.id === selectedPeriodId),
    [data, selectedPeriodId],
  );

  useEffect(() => {
    if (!selectedPeriod) return;
    const d = defaultDateForPeriod(selectedPeriod.month, selectedPeriod.year);
    setAdvanceDate(d);
    setPayDate(d);
    setAdjDate(d);
  }, [selectedPeriod?.id, selectedPeriod?.month, selectedPeriod?.year]);

  if (loading && !data) return <p className="muted">جاري التحميل…</p>;
  if (error && !data) {
    return (
      <div className="page">
        <p className="text-warn">{error}</p>
        <Link href="/workers" className="link">
          العودة إلى العمال
        </Link>
      </div>
    );
  }
  if (!data) return null;

  const { worker, periods, advances, payments, adjustments, assignments, balance, taskBalance } =
    data;

  const periodLocked =
    !!selectedPeriod && isPeriodSettled(selectedPeriod.remainingAmount);
  const moneyDisabled =
    !worker.isActive ||
    (worker.workerType === "salaried" && (!selectedPeriodId || periodLocked));

  const periodAdvances =
    worker.workerType === "salaried"
      ? advances.filter((a) => a.salaryPeriodId === selectedPeriodId)
      : advances.filter((a) => !a.salaryPeriodId);
  const periodPayments =
    worker.workerType === "salaried"
      ? payments.filter((p) => p.salaryPeriodId === selectedPeriodId)
      : payments.filter((p) => !p.salaryPeriodId);
  const periodAdjustments = adjustments.filter(
    (a) => a.salaryPeriodId === selectedPeriodId,
  );

  const kpiAdvances =
    worker.workerType === "salaried"
      ? (selectedPeriod?.totalAdvances ?? 0)
      : balance.totalAdvances;
  const kpiPayments =
    worker.workerType === "salaried"
      ? (selectedPeriod?.totalPayments ?? 0)
      : balance.totalPayments;
  const kpiRemaining =
    worker.workerType === "salaried"
      ? (selectedPeriod?.remainingAmount ?? 0)
      : balance.remainingBalance;

  const globalUnpaid =
    worker.workerType === "salaried" ? balance.remainingBalance : 0;

  async function handleEdit(input: WorkerInput) {
    await workersFetch(`/api/workers/${worker.id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    await load();
  }

  async function createPeriod() {
    try {
      const preview = await workersFetch<{
        unpaidTotal: number;
      }>(`/api/workers/${worker.id}/salary-periods?preview=carry`);

      let carryOverUnpaid = false;
      if (preview.unpaidTotal > 0) {
        carryOverUnpaid = window.confirm(
          `ترحيل المتبقي؟\n\nيوجد متبقي غير مدفوع عبر الأشهر السابقة: ${formatDA(preview.unpaidTotal)}.\n\nموافق = ترحيل المتبقي لهذا الشهر كمكافأة\nإلغاء = إنشاء شهر مستقل بدون ترحيل`,
        );
      }

      const period = await workersFetch<SalaryPeriod>(
        `/api/workers/${worker.id}/salary-periods`,
        {
          method: "POST",
          body: JSON.stringify({
            month: periodMonth,
            year: periodYear,
            carryOverUnpaid,
          }),
        },
      );
      setSelectedPeriodId(period.id);
      await load();
      showToast("تم إنشاء فترة الراتب");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطأ");
    }
  }

  async function submitAdvance() {
    const amount = Number(advanceAmount);
    if (amount <= 0) {
      showToast("المبلغ يجب أن يكون أكبر من صفر");
      return;
    }
    try {
      await workersFetch(`/api/workers/${worker.id}/advances`, {
        method: "POST",
        body: JSON.stringify({
          amount,
          date: advanceDate,
          note: advanceNote,
          salaryPeriodId:
            worker.workerType === "salaried" ? selectedPeriodId : undefined,
          carryOverExcess: advanceCarry,
        }),
      });
      setAdvanceAmount("");
      setAdvanceNote("");
      setAdvanceCarry(false);
      await load();
      showToast("تمت إضافة السلفة");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطأ");
    }
  }

  async function submitPayment() {
    const amount = Number(payAmount);
    if (amount <= 0) {
      showToast("المبلغ يجب أن يكون أكبر من صفر");
      return;
    }
    try {
      await workersFetch(`/api/workers/${worker.id}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount,
          date: payDate,
          note: payNote,
          salaryPeriodId:
            worker.workerType === "salaried" ? selectedPeriodId : undefined,
          carryOverExcess: payCarry,
        }),
      });
      setPayAmount("");
      setPayNote("");
      setPayCarry(false);
      await load();
      showToast("تمت إضافة الدفعة");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطأ");
    }
  }

  async function submitAdjustment() {
    const amount = Number(adjAmount);
    if (amount <= 0 || !selectedPeriodId) {
      showToast("المبلغ يجب أن يكون أكبر من صفر");
      return;
    }
    try {
      await workersFetch(`/api/workers/${worker.id}/adjustments`, {
        method: "POST",
        body: JSON.stringify({
          kind: adjKind,
          amount,
          date: adjDate,
          note: adjNote,
          salaryPeriodId: selectedPeriodId,
        }),
      });
      setAdjAmount("");
      setAdjNote("");
      setAdjOpen(false);
      await load();
      showToast(adjKind === "bonus" ? "تمت إضافة المكافأة" : "تمت إضافة الخصم");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطأ");
    }
  }

  function openEdit(target: EditTarget) {
    setEditTarget(target);
    setEditAmount(String(target.row.amount));
    setEditDate(target.row.date);
    setEditNote(target.row.note);
    if (target.type === "adjustment") setEditKind(target.row.kind);
  }

  async function saveEdit() {
    if (!editTarget) return;
    const amount = Number(editAmount);
    if (amount <= 0) {
      showToast("المبلغ يجب أن يكون أكبر من صفر");
      return;
    }
    if (!window.confirm("تأكيد تعديل السجل؟")) return;
    try {
      const path =
        editTarget.type === "advance"
          ? `/api/workers/${worker.id}/advances/${editTarget.row.id}`
          : editTarget.type === "payment"
            ? `/api/workers/${worker.id}/payments/${editTarget.row.id}`
            : `/api/workers/${worker.id}/adjustments/${editTarget.row.id}`;
      await workersFetch(path, {
        method: "PATCH",
        body: JSON.stringify({
          amount,
          date: editDate,
          note: editNote,
          ...(editTarget.type === "adjustment" ? { kind: editKind } : {}),
        }),
      });
      setEditTarget(null);
      await load();
      showToast("تم التعديل");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطأ");
    }
  }

  async function removeEntry(target: EditTarget) {
    if (!window.confirm("تأكيد حذف هذا السجل؟ لا يمكن التراجع.")) return;
    try {
      const path =
        target.type === "advance"
          ? `/api/workers/${worker.id}/advances/${target.row.id}`
          : target.type === "payment"
            ? `/api/workers/${worker.id}/payments/${target.row.id}`
            : `/api/workers/${worker.id}/adjustments/${target.row.id}`;
      await workersFetch(path, { method: "DELETE" });
      await load();
      showToast("تم الحذف");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطأ");
    }
  }

  function printPeriod(p: SalaryPeriod) {
    openPayrollReceipt({
      kind: "period",
      workerName: worker.fullName,
      periodMonth: p.month,
      periodYear: p.year,
      amount: p.totalPayments,
      remainingBalance: p.remainingAmount,
      date: todayISO(),
      baseSalary: p.monthlySalarySnapshot,
      netSalary: p.netSalary,
      totalBonuses: p.totalBonuses,
      totalDeductions: p.totalDeductions,
      totalAdvances: p.totalAdvances,
      totalPayments: p.totalPayments,
      adjustments: adjustments.filter((a) => a.salaryPeriodId === p.id),
      note: `حالة: ${SALARY_STATUS_LABELS[p.status]}`,
    });
  }

  function printAdvance(a: WorkerAdvance) {
    const period = periods.find((p) => p.id === a.salaryPeriodId);
    openPayrollReceipt({
      kind: "advance",
      workerName: worker.fullName,
      periodMonth: period?.month,
      periodYear: period?.year,
      amount: a.amount,
      remainingBalance: period?.remainingAmount ?? balance.remainingBalance,
      date: a.date,
      note: a.note,
    });
  }

  function printPayment(pmt: WorkerPayment) {
    const period = periods.find((p) => p.id === pmt.salaryPeriodId);
    openPayrollReceipt({
      kind: "payment",
      workerName: worker.fullName,
      periodMonth: period?.month,
      periodYear: period?.year,
      amount: pmt.amount,
      remainingBalance: period?.remainingAmount ?? balance.remainingBalance,
      date: pmt.date,
      note: pmt.note,
    });
  }

  function printStatement() {
    openWorkerStatement({
      worker,
      periods,
      advances,
      payments,
      adjustments,
      assignments,
      balance,
      taskBalance,
      printedAt: todayISO(),
    });
  }

  function fillPayRemaining() {
    if (!selectedPeriod || selectedPeriod.remainingAmount <= 0) return;
    setPayAmount(String(selectedPeriod.remainingAmount));
    setPayNote("تسديد راتب الشهر");
  }

  return (
    <div className="page">
      {toast && (
        <div className="toast toast--visible" role="status">
          {toast}
        </div>
      )}

      <header className="page__header">
        <div>
          <p className="eyebrow">
            <Link href="/workers" className="link">
              العمال
            </Link>{" "}
            / {WORKER_TYPE_LABELS[worker.workerType]}
          </p>
          <h1 className="page__title">
            {worker.fullName}{" "}
            <span className={`badge ${worker.isActive ? "badge--termine" : ""}`}>
              {worker.isActive ? "نشط" : "معطل"}
            </span>
          </h1>
          {worker.workerType === "salaried" && globalUnpaid > 0 && (
            <p className="muted" style={{ marginTop: "0.35rem" }}>
              إجمالي المتبقي عبر كل الأشهر:{" "}
              <strong className="font-mono text-warn">{formatDA(globalUnpaid)}</strong>
            </p>
          )}
        </div>
        <div className="page__actions">
          <button type="button" className="btn btn--primary" onClick={printStatement}>
            طباعة كشف
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setEditOpen(true)}>
            تعديل
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              await workersFetch(`/api/workers/${worker.id}`, {
                method: "PATCH",
                body: JSON.stringify({ isActive: !worker.isActive }),
              });
              await load();
            }}
          >
            {worker.isActive ? "تعطيل" : "تفعيل"}
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={async () => {
              const ok = window.confirm(
                `حذف العامل «${worker.fullName}» نهائياً؟\nسيتم حذف السلف والمدفوعات وفترات الراتب والتعيينات.\nلا يمكن التراجع.`,
              );
              if (!ok) return;
              const typed = window.prompt(
                `للتأكيد اكتب اسم العامل بالضبط:\n${worker.fullName}`,
              );
              if (typed !== worker.fullName) {
                showToast("تم إلغاء الحذف");
                return;
              }
              try {
                await workersFetch(`/api/workers/${worker.id}`, { method: "DELETE" });
                router.push("/workers");
              } catch (err) {
                showToast(err instanceof Error ? err.message : "تعذّر الحذف");
              }
            }}
          >
            حذف
          </button>
        </div>
      </header>

      {!worker.isActive && (
        <p className="text-warn" style={{ marginBottom: "0.75rem" }}>
          العامل معطل — العرض فقط. لا يمكن إضافة سلف أو مدفوعات أو فترات جديدة.
        </p>
      )}

      <section className="stat-strip" aria-label="الرصيد">
        <article className="stat">
          <p className="stat__label">
            السلف
            {selectedPeriod ? ` · ${formatSalaryPeriodLabel(selectedPeriod.month, selectedPeriod.year)}` : ""}
          </p>
          <p className="stat__value font-mono">{formatDA(kpiAdvances)}</p>
        </article>
        <article className="stat">
          <p className="stat__label">المدفوعات</p>
          <p className="stat__value font-mono">{formatDA(kpiPayments)}</p>
        </article>
        <article className="stat">
          <p className="stat__label">
            المتبقي
            {worker.workerType === "salaried" &&
              globalUnpaid > 0 &&
              selectedPeriod &&
              globalUnpaid !== selectedPeriod.remainingAmount && (
                <span className="badge" style={{ marginInlineStart: "0.4rem" }}>
                  كل الأشهر {formatDA(globalUnpaid)}
                </span>
              )}
          </p>
          <p
            className={`stat__value font-mono ${
              kpiRemaining > 0 ? "text-warn" : "text-ok"
            }`}
          >
            {formatDA(kpiRemaining)}
          </p>
        </article>
        {selectedPeriod && (
          <article className="stat">
            <p className="stat__label">الصافي</p>
            <p className="stat__value font-mono">{formatDA(selectedPeriod.netSalary)}</p>
          </article>
        )}
        {taskBalance && (
          <>
            <article className="stat">
              <p className="stat__label">مشاريع منتهية</p>
              <p className="stat__value">{taskBalance.completedProjectsCount}</p>
            </article>
            <article className="stat">
              <p className="stat__label">المستحق</p>
              <p className="stat__value font-mono">
                {formatDA(taskBalance.completedProjectsTotal)}
              </p>
            </article>
          </>
        )}
      </section>

      <div className="detail-grid">
        <section className="panel">
          <div className="panel__head">
            <h2>المعلومات الشخصية</h2>
            <span className={`badge ${worker.isActive ? "badge--termine" : ""}`}>
              {worker.isActive ? "نشط" : "معطل"}
            </span>
          </div>
          <dl className="kv">
            <div>
              <dt>الهاتف</dt>
              <dd className="font-mono" dir="ltr">
                {worker.phone || "—"}
              </dd>
            </div>
            <div>
              <dt>النوع</dt>
              <dd>{WORKER_TYPE_LABELS[worker.workerType]}</dd>
            </div>
            {worker.workerType === "salaried" ? (
              <>
                <div>
                  <dt>المنصب</dt>
                  <dd>{worker.position || "—"}</dd>
                </div>
                <div>
                  <dt>الراتب الشهري الحالي</dt>
                  <dd className="font-mono">{formatDA(worker.monthlySalary ?? 0)}</dd>
                </div>
              </>
            ) : (
              <div>
                <dt>التخصص</dt>
                <dd>{worker.specialty || "—"}</dd>
              </div>
            )}
            {worker.notes && (
              <div>
                <dt>ملاحظات</dt>
                <dd>{worker.notes}</dd>
              </div>
            )}
          </dl>
        </section>

        {worker.workerType === "salaried" && (
          <section className="panel">
            <div className="panel__head">
              <h2>فترات الراتب</h2>
              {selectedPeriod && (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setAdjOpen((v) => !v)}
                  disabled={!worker.isActive || !selectedPeriodId}
                >
                  مكافآت / خصومات
                </button>
              )}
            </div>
            <div className="pay-form" style={{ marginBottom: "1rem" }}>
              <select
                value={periodMonth}
                onChange={(e) => setPeriodMonth(Number(e.target.value))}
                disabled={!worker.isActive}
              >
                {MONTH_LABELS.slice(1).map((label, i) => (
                  <option key={label} value={i + 1}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={periodYear}
                onChange={(e) => setPeriodYear(Number(e.target.value))}
                dir="ltr"
                min={2000}
                max={2100}
                disabled={!worker.isActive}
              />
              <button
                type="button"
                className="btn btn--primary"
                onClick={createPeriod}
                disabled={!worker.isActive}
              >
                إنشاء شهر
              </button>
            </div>

            {adjOpen && selectedPeriod && (
              <div className="payroll-adj" style={{ marginBottom: "1rem" }}>
                <p className="muted" style={{ marginBottom: "0.5rem" }}>
                  المكافآت والخصومات — {formatSalaryPeriodLabel(selectedPeriod.month, selectedPeriod.year)}
                </p>
                <form
                  className="pay-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitAdjustment();
                  }}
                >
                  <select
                    value={adjKind}
                    onChange={(e) => setAdjKind(e.target.value as SalaryAdjustmentKind)}
                  >
                    <option value="bonus">مكافأة / ساعات إضافية (+)</option>
                    <option value="deduction">خصم / غياب / تأخير (−)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    placeholder="المبلغ دج"
                    value={adjAmount}
                    onChange={(e) => setAdjAmount(e.target.value)}
                    required
                    dir="ltr"
                  />
                  <input
                    type="date"
                    value={adjDate}
                    onChange={(e) => setAdjDate(e.target.value)}
                    dir="ltr"
                    required
                  />
                  <input
                    placeholder="السبب / ملاحظة"
                    value={adjNote}
                    onChange={(e) => setAdjNote(e.target.value)}
                  />
                  <button type="submit" className="btn btn--primary">
                    إضافة
                  </button>
                </form>
                <ul className="payment-list">
                  {periodAdjustments.length === 0 && (
                    <li className="muted">لا توجد مكافآت أو خصومات.</li>
                  )}
                  {periodAdjustments.map((a) => (
                    <li key={a.id}>
                      <div>
                        <span className="badge">
                          {ADJUSTMENT_KIND_LABELS[a.kind]}
                        </span>{" "}
                        {a.attendanceId && (
                          <span className="badge badge--termine">من التوقيت</span>
                        )}{" "}
                        <strong className="font-mono">{formatDA(a.amount)}</strong>
                        <span className="muted">
                          {" "}
                          · {formatDate(a.date)}
                          {a.note ? ` · ${a.note}` : ""}
                        </span>
                      </div>
                      {!a.attendanceId ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn--ghost"
                            onClick={() => openEdit({ type: "adjustment", row: a })}
                            disabled={!worker.isActive}
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost"
                            onClick={() => void removeEntry({ type: "adjustment", row: a })}
                            disabled={!worker.isActive}
                          >
                            حذف
                          </button>
                        </div>
                      ) : (
                        <span className="muted" style={{ fontSize: "0.85rem" }}>
                          يُدار من صفحة التوقيت
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {periods.length === 0 ? (
              <p className="muted">لا توجد فترات بعد.</p>
            ) : (
              <>
                <div className="table-wrap desktop-only">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>الفترة</th>
                        <th>الأساسي</th>
                        <th>مكافآت/خصومات</th>
                        <th>الصافي</th>
                        <th>سلف</th>
                        <th>مدفوع</th>
                        <th>متبقي</th>
                        <th>الحالة</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {periods.map((p) => {
                        const adjNet = p.totalBonuses - p.totalDeductions;
                        return (
                          <tr
                            key={p.id}
                            className={selectedPeriodId === p.id ? "is-selected" : undefined}
                            onClick={() => setSelectedPeriodId(p.id)}
                            style={{ cursor: "pointer" }}
                          >
                            <td>{formatSalaryPeriodLabel(p.month, p.year)}</td>
                            <td className="font-mono">{formatDA(p.monthlySalarySnapshot)}</td>
                            <td className="font-mono">
                              {adjNet === 0
                                ? "—"
                                : `${adjNet > 0 ? "+" : ""}${formatDA(adjNet)}`}
                            </td>
                            <td className="font-mono">{formatDA(p.netSalary)}</td>
                            <td className="font-mono">{formatDA(p.totalAdvances)}</td>
                            <td className="font-mono">{formatDA(p.totalPayments)}</td>
                            <td className="font-mono">{formatDA(p.remainingAmount)}</td>
                            <td>{SALARY_STATUS_LABELS[p.status]}</td>
                            <td>
                              <button
                                type="button"
                                className="btn btn--ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  printPeriod(p);
                                }}
                              >
                                طباعة وصل
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="list-cards mobile-only">
                  {periods.map((p) => {
                    const adjNet = p.totalBonuses - p.totalDeductions;
                    const selected = selectedPeriodId === p.id;
                    return (
                      <li
                        key={p.id}
                        className={`list-card list-card--selectable ${selected ? "is-selected" : ""}`}
                        onClick={() => setSelectedPeriodId(p.id)}
                      >
                        <div className="list-card__head">
                          <div>
                            <p className="list-card__title">
                              {formatSalaryPeriodLabel(p.month, p.year)}
                            </p>
                            <p className="list-card__meta muted">
                              {SALARY_STATUS_LABELS[p.status]}
                            </p>
                          </div>
                          <span
                            className={`font-mono ${p.remainingAmount > 0 ? "text-warn" : "text-ok"}`}
                          >
                            {formatDA(p.remainingAmount)}
                          </span>
                        </div>
                        <dl className="list-card__grid">
                          <div>
                            <dt>الصافي</dt>
                            <dd className="font-mono">{formatDA(p.netSalary)}</dd>
                          </div>
                          <div>
                            <dt>سلف</dt>
                            <dd className="font-mono">{formatDA(p.totalAdvances)}</dd>
                          </div>
                          <div>
                            <dt>مدفوع</dt>
                            <dd className="font-mono">{formatDA(p.totalPayments)}</dd>
                          </div>
                        </dl>
                        {adjNet !== 0 && (
                          <p className="list-card__extra muted">
                            تعديلات: {adjNet > 0 ? "+" : ""}
                            {formatDA(adjNet)}
                          </p>
                        )}
                        <div className="list-card__actions">
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              printPeriod(p);
                            }}
                          >
                            طباعة وصل
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {selectedPeriod && (
              <p className="muted" style={{ marginTop: "0.75rem" }}>
                الفترة المحددة:{" "}
                {formatSalaryPeriodLabel(selectedPeriod.month, selectedPeriod.year)} — المتبقي{" "}
                {formatDA(selectedPeriod.remainingAmount)}
                {periodLocked ? " — خالص (النماذج مقفلة)" : ""}
              </p>
            )}
          </section>
        )}
      </div>

      {worker.workerType === "task" && (
        <section className="panel">
          <div className="panel__head">
            <h2>مشاريع المطابخ المعيّنة</h2>
          </div>
          {assignments.length === 0 ? (
            <p className="muted">لا توجد تعيينات.</p>
          ) : (
            <>
              <div className="table-wrap desktop-only">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>المشروع</th>
                      <th>السعر المتفق</th>
                      <th>الحالة</th>
                      <th>البداية</th>
                      <th>النهاية</th>
                      <th>حالي؟</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <Link href={`/clients/${a.projectId}`} className="link">
                            {a.projectLabel || a.projectId}
                          </Link>
                        </td>
                        <td className="font-mono">{formatDA(a.agreedPrice)}</td>
                        <td>{ASSIGNMENT_STATUS_LABELS[a.status]}</td>
                        <td>{a.startDate ? formatDate(a.startDate) : "—"}</td>
                        <td>{a.endDate ? formatDate(a.endDate) : "—"}</td>
                        <td>{a.isCurrent ? "نعم" : "سابق"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="list-cards mobile-only">
                {assignments.map((a) => (
                  <li key={a.id} className="list-card">
                    <div className="list-card__head">
                      <div>
                        <Link href={`/clients/${a.projectId}`} className="list-card__title">
                          {a.projectLabel || a.projectId}
                        </Link>
                        <p className="list-card__meta muted">
                          {ASSIGNMENT_STATUS_LABELS[a.status]}
                          {a.isCurrent ? " · حالي" : " · سابق"}
                        </p>
                      </div>
                      <span className="font-mono">{formatDA(a.agreedPrice)}</span>
                    </div>
                    <p className="list-card__extra muted">
                      {a.startDate ? formatDate(a.startDate) : "—"}
                      {" → "}
                      {a.endDate ? formatDate(a.endDate) : "—"}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <div className="detail-grid">
        <section className="panel">
          <div className="panel__head">
            <h2>السلف</h2>
          </div>
          {worker.workerType === "salaried" && !selectedPeriodId && (
            <p className="muted">أنشئ أو اختر فترة راتب أولاً.</p>
          )}
          {periodLocked && (
            <p className="muted">الشهر خالص — لا يمكن إضافة سلفة.</p>
          )}
          <form
            className="pay-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitAdvance();
            }}
          >
            <input
              type="number"
              min={1}
              placeholder="المبلغ دج"
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(e.target.value)}
              required
              dir="ltr"
              disabled={moneyDisabled}
            />
            <input
              type="date"
              value={advanceDate}
              onChange={(e) => setAdvanceDate(e.target.value)}
              dir="ltr"
              required
              disabled={moneyDisabled}
            />
            <input
              placeholder="ملاحظة"
              value={advanceNote}
              onChange={(e) => setAdvanceNote(e.target.value)}
              disabled={moneyDisabled}
            />
            <button type="submit" className="btn btn--primary" disabled={moneyDisabled}>
              إضافة سلفة
            </button>
          </form>
          {worker.workerType === "salaried" && !periodLocked && worker.isActive && (
            <label
              className="muted"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                marginTop: "0.5rem",
                marginBottom: "0.75rem",
              }}
            >
              <input
                type="checkbox"
                checked={advanceCarry}
                onChange={(e) => setAdvanceCarry(e.target.checked)}
              />
              ترحيل الفائض للشهر القادم
            </label>
          )}
          <ul className="payment-list">
            {periodAdvances.length === 0 && <li className="muted">لا توجد سلف.</li>}
            {periodAdvances.map((a) => (
              <li key={a.id}>
                <div>
                  <strong className="font-mono">{formatDA(a.amount)}</strong>
                  <span className="muted">
                    {" "}
                    · {formatDate(a.date)}
                    {a.note ? ` · ${a.note}` : ""}
                  </span>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => printAdvance(a)}
                  >
                    طباعة
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => openEdit({ type: "advance", row: a })}
                    disabled={!worker.isActive}
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => void removeEntry({ type: "advance", row: a })}
                    disabled={!worker.isActive}
                  >
                    حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>المدفوعات</h2>
          </div>
          {periodLocked && (
            <p className="muted">الشهر خالص — لا يمكن إضافة دفعة.</p>
          )}
          <form
            className="pay-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitPayment();
            }}
          >
            <input
              type="number"
              min={1}
              placeholder="المبلغ دج"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              required
              dir="ltr"
              disabled={moneyDisabled}
            />
            <input
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              dir="ltr"
              required
              disabled={moneyDisabled}
            />
            <input
              placeholder="ملاحظة"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              disabled={moneyDisabled}
            />
            <button type="submit" className="btn btn--primary" disabled={moneyDisabled}>
              إضافة دفعة
            </button>
          </form>
          {worker.workerType === "salaried" &&
            selectedPeriod &&
            selectedPeriod.remainingAmount > 0 &&
            worker.isActive &&
            !periodLocked && (
              <div style={{ marginTop: "0.5rem", marginBottom: "0.75rem" }}>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={fillPayRemaining}
                >
                  تسديد المتبقي ({formatDA(selectedPeriod.remainingAmount)})
                </button>
                <label
                  className="muted"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    marginTop: "0.5rem",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={payCarry}
                    onChange={(e) => setPayCarry(e.target.checked)}
                  />
                  ترحيل الفائض للشهر القادم
                </label>
              </div>
            )}
          <ul className="payment-list">
            {periodPayments.length === 0 && <li className="muted">لا توجد مدفوعات.</li>}
            {periodPayments.map((p) => (
              <li key={p.id}>
                <div>
                  <strong className="font-mono">{formatDA(p.amount)}</strong>
                  <span className="muted">
                    {" "}
                    · {formatDate(p.date)}
                    {p.note ? ` · ${p.note}` : ""}
                  </span>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => printPayment(p)}
                  >
                    طباعة
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => openEdit({ type: "payment", row: p })}
                    disabled={!worker.isActive}
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => void removeEntry({ type: "payment", row: p })}
                    disabled={!worker.isActive}
                  >
                    حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {editTarget && (
        <div className="modal-root" role="dialog" aria-modal="true">
          <button
            type="button"
            className="modal-backdrop"
            aria-label="إغلاق"
            onClick={() => setEditTarget(null)}
          />
          <div className="modal" style={{ maxWidth: 420 }}>
            <header className="modal__head">
              <h2>
                تعديل{" "}
                {editTarget.type === "advance"
                  ? "سلفة"
                  : editTarget.type === "payment"
                    ? "دفعة"
                    : "تعديل راتب"}
              </h2>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setEditTarget(null)}
              >
                إغلاق
              </button>
            </header>
            <div className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
              {editTarget.type === "adjustment" && (
                <label className="field">
                  <span>النوع</span>
                  <select
                    value={editKind}
                    onChange={(e) => setEditKind(e.target.value as SalaryAdjustmentKind)}
                  >
                    <option value="bonus">مكافأة</option>
                    <option value="deduction">خصم</option>
                  </select>
                </label>
              )}
              <label className="field">
                <span>المبلغ</span>
                <input
                  type="number"
                  min={1}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  dir="ltr"
                />
              </label>
              <label className="field">
                <span>التاريخ</span>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  dir="ltr"
                />
              </label>
              <label className="field">
                <span>ملاحظة</span>
                <input value={editNote} onChange={(e) => setEditNote(e.target.value)} />
              </label>
            </div>
            <div className="modal__foot">
              <button type="button" className="btn btn--primary" onClick={() => void saveEdit()}>
                حفظ
              </button>
            </div>
          </div>
        </div>
      )}

      <WorkerForm
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEdit}
        initial={worker}
      />
    </div>
  );
}
