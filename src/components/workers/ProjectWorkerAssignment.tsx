"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatDA, formatDate, todayISO } from "@/lib/format";
import { workersFetch } from "@/lib/workers/api";
import { ASSIGNMENT_STATUS_LABELS } from "@/lib/workers/labels";
import type {
  AssignmentStatus,
  WorkerListItem,
  WorkerProjectAssignment,
} from "@/lib/workers/types";

type Props = {
  projectId: string;
  projectLabel: string;
};

export function ProjectWorkerAssignment({ projectId, projectLabel }: Props) {
  const [current, setCurrent] = useState<WorkerProjectAssignment | null>(null);
  const [history, setHistory] = useState<WorkerProjectAssignment[]>([]);
  const [taskWorkers, setTaskWorkers] = useState<WorkerListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [replaceMode, setReplaceMode] = useState(false);

  const [workerId, setWorkerId] = useState("");
  const [agreedPrice, setAgreedPrice] = useState("");
  const [status, setStatus] = useState<AssignmentStatus>("todo");
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [assignments, workers] = await Promise.all([
        workersFetch<WorkerProjectAssignment[]>(
          `/api/workers/assignments?projectId=${encodeURIComponent(projectId)}`,
        ),
        workersFetch<WorkerListItem[]>("/api/workers?type=task&active=active"),
      ]);
      const cur = assignments.find((a) => a.isCurrent) ?? null;
      setCurrent(cur);
      setHistory(assignments.filter((a) => !a.isCurrent));
      setTaskWorkers(workers);
      if (!workerId && workers[0]) setWorkerId(workers[0].id);
      if (cur) {
        setStatus(cur.status);
        setStartDate(cur.startDate ?? todayISO());
        setEndDate(cur.endDate ?? "");
        setNotes(cur.notes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر التحميل");
    } finally {
      setLoading(false);
    }
  }, [projectId, workerId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function submitAssign() {
    const price = Number(agreedPrice);
    if (!workerId || price <= 0) return;
    try {
      await workersFetch("/api/workers/assignments", {
        method: "POST",
        body: JSON.stringify({
          workerId,
          projectId,
          projectLabel,
          agreedPrice: price,
          status,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          notes,
          replace: replaceMode && Boolean(current),
        }),
      });
      setShowForm(false);
      setReplaceMode(false);
      setAgreedPrice("");
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "خطأ");
    }
  }

  async function updateCurrent(patch: Partial<{
    status: AssignmentStatus;
    startDate: string;
    endDate: string;
    notes: string;
  }>) {
    if (!current) return;
    try {
      await workersFetch(`/api/workers/assignments/${current.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "خطأ");
    }
  }

  return (
    <section className="panel">
      <div className="panel__head">
        <h2>العامل المسؤول / Ouvrier responsable</h2>
        {!current && !showForm && (
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={() => {
              setReplaceMode(false);
              setShowForm(true);
            }}
          >
            تعيين عامل
          </button>
        )}
        {current && !showForm && (
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => {
              setReplaceMode(true);
              setShowForm(true);
              setAgreedPrice(String(current.agreedPrice));
            }}
          >
            استبدال العامل
          </button>
        )}
      </div>

      {loading && <p className="muted">جاري التحميل…</p>}
      {error && <p className="text-warn">{error}</p>}

      {!loading && current && !showForm && (
        <>
          <dl className="kv">
            <div>
              <dt>العامل</dt>
              <dd>
                <Link href={`/workers/${current.workerId}`} className="link-strong">
                  {current.workerName ?? current.workerId}
                </Link>
              </dd>
            </div>
            <div>
              <dt>السعر المتفق عليه للمطبخ كاملاً</dt>
              <dd className="font-mono">{formatDA(current.agreedPrice)}</dd>
            </div>
            <div>
              <dt>الحالة</dt>
              <dd>
                <select
                  value={current.status}
                  onChange={(e) =>
                    void updateCurrent({ status: e.target.value as AssignmentStatus })
                  }
                >
                  {(Object.keys(ASSIGNMENT_STATUS_LABELS) as AssignmentStatus[]).map(
                    (s) => (
                      <option key={s} value={s}>
                        {ASSIGNMENT_STATUS_LABELS[s]}
                      </option>
                    ),
                  )}
                </select>
              </dd>
            </div>
            <div>
              <dt>تاريخ البداية</dt>
              <dd>
                <input
                  type="date"
                  value={current.startDate ?? ""}
                  onChange={(e) => void updateCurrent({ startDate: e.target.value })}
                  dir="ltr"
                />
              </dd>
            </div>
            <div>
              <dt>تاريخ النهاية</dt>
              <dd>
                <input
                  type="date"
                  value={current.endDate ?? ""}
                  onChange={(e) => void updateCurrent({ endDate: e.target.value })}
                  dir="ltr"
                />
              </dd>
            </div>
            <div>
              <dt>ملاحظات</dt>
              <dd>
                <input
                  value={current.notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onBlur={() => {
                    if (notes !== current.notes) void updateCurrent({ notes });
                  }}
                />
              </dd>
            </div>
          </dl>
        </>
      )}

      {!loading && !current && !showForm && (
        <p className="muted">لم يُعيَّن عامل لهذا المطبخ بعد.</p>
      )}

      {showForm && (
        <div className="form-grid" style={{ marginTop: "0.5rem" }}>
          <label className="field">
            <span>{replaceMode ? "العامل الجديد" : "العامل"}</span>
            <select value={workerId} onChange={(e) => setWorkerId(e.target.value)} required>
              {taskWorkers.length === 0 && <option value="">لا يوجد عمال مهمة نشطون</option>}
              {taskWorkers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.fullName}
                  {w.specialty ? ` — ${w.specialty}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>السعر المتفق عليه (دج)</span>
            <input
              type="number"
              min={1}
              required
              value={agreedPrice}
              onChange={(e) => setAgreedPrice(e.target.value)}
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>الحالة</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
            >
              {(Object.keys(ASSIGNMENT_STATUS_LABELS) as AssignmentStatus[]).map((s) => (
                <option key={s} value={s}>
                  {ASSIGNMENT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>تاريخ البداية</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              dir="ltr"
            />
          </label>
          <label className="field">
            <span>تاريخ النهاية</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              dir="ltr"
            />
          </label>
          <label className="field field--full">
            <span>ملاحظات</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="field field--full" style={{ display: "flex", gap: "0.5rem" }}>
            <button type="button" className="btn btn--primary" onClick={() => void submitAssign()}>
              {replaceMode ? "استبدال وحفظ السجل" : "تعيين"}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setShowForm(false);
                setReplaceMode(false);
              }}
            >
              إلغاء
            </button>
          </div>
          {replaceMode && (
            <p className="muted field--full">
              سيتم الاحتفاظ بالتعيين السابق في السجل المالي دون تعديله.
            </p>
          )}
        </div>
      )}

      {history.length > 0 && (
        <>
          <div className="panel__head" style={{ marginTop: "1.25rem" }}>
            <h3>سجل التعيينات السابق</h3>
          </div>
          <div className="table-wrap desktop-only">
            <table className="data-table">
              <thead>
                <tr>
                  <th>العامل</th>
                  <th>السعر</th>
                  <th>الحالة</th>
                  <th>الفترة</th>
                </tr>
              </thead>
              <tbody>
                {history.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/workers/${a.workerId}`} className="link">
                        {a.workerName ?? a.workerId}
                      </Link>
                    </td>
                    <td className="font-mono">{formatDA(a.agreedPrice)}</td>
                    <td>{ASSIGNMENT_STATUS_LABELS[a.status]}</td>
                    <td>
                      {a.startDate ? formatDate(a.startDate) : "—"}
                      {" → "}
                      {a.endDate ? formatDate(a.endDate) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="list-cards mobile-only">
            {history.map((a) => (
              <li key={a.id} className="list-card">
                <div className="list-card__head">
                  <div>
                    <Link href={`/workers/${a.workerId}`} className="list-card__title">
                      {a.workerName ?? a.workerId}
                    </Link>
                    <p className="list-card__meta muted">
                      {ASSIGNMENT_STATUS_LABELS[a.status]}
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
  );
}
