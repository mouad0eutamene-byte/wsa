"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatDA } from "@/lib/format";
import { workersFetch } from "@/lib/workers/api";
import {
  formatSalaryPeriodLabel,
  MONTH_LABELS,
  SALARY_STATUS_LABELS,
  WORKER_TYPE_LABELS,
} from "@/lib/workers/labels";
import type {
  BulkSalaryPeriodResult,
  Worker,
  WorkerInput,
  WorkerListItem,
  WorkersDashboardStats,
  WorkerType,
} from "@/lib/workers/types";
import { PointageBoard } from "./PointageBoard";
import { WorkerAdminPanel } from "./WorkerAdminPanel";
import { WorkerForm } from "./WorkerForm";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export function WorkersDashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") === "pointage" ? "pointage" : "admin";

  const [stats, setStats] = useState<WorkersDashboardStats | null>(null);
  const [workers, setWorkers] = useState<WorkerListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<WorkerType | "all">("all");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "inactive">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function setView(next: "admin" | "pointage") {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "pointage") params.set("view", "pointage");
    else params.delete("view");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const now = new Date();
  const [bulkMonth, setBulkMonth] = useState(now.getMonth() + 1);
  const [bulkYear, setBulkYear] = useState(now.getFullYear());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 4500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Single request — dashboard already returns workers with balances.
      // Avoids a second identical listWorkersWithBalances() round-trip.
      const dash = await workersFetch<{
        stats: WorkersDashboardStats;
        workers: WorkerListItem[];
      }>("/api/workers/dashboard");
      setStats(dash.stats);
      setWorkers(dash.workers);
      setSelectedId((current) => {
        if (current && dash.workers.some((w) => w.id === current)) return current;
        return dash.workers[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر التحميل");
    } finally {
      setLoading(false);
    }
  }, []);

  // Pointage has its own API — don't block that tab on the heavy dashboard fetch.
  useEffect(() => {
    if (view === "pointage") return;
    if (stats) return;
    void load();
  }, [view, stats, load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workers.filter((w) => {
      if (typeFilter !== "all" && w.workerType !== typeFilter) return false;
      if (activeFilter === "active" && !w.isActive) return false;
      if (activeFilter === "inactive" && w.isActive) return false;
      if (!q) return true;
      return (
        w.fullName.toLowerCase().includes(q) ||
        w.phone.includes(q) ||
        w.roleLabel.toLowerCase().includes(q)
      );
    });
  }, [workers, query, typeFilter, activeFilter]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filtered.some((w) => w.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  async function handleCreate(input: WorkerInput) {
    const created = await workersFetch<Worker>("/api/workers", {
      method: "POST",
      body: JSON.stringify(input),
    });
    await load();
    setSelectedId(created.id);
  }

  async function runBulkCreate() {
    const label = formatSalaryPeriodLabel(bulkMonth, bulkYear);
    const proceed = window.confirm(
      `إنشاء شهر ${label} لكل الموظفين النشطين؟\n(المعطّلون مستثنون)`,
    );
    if (!proceed) return;
    const carryOverUnpaid = window.confirm(
      `ترحيل المتبقي إلى ${label} عند وجوده؟\nموافق = ترحيل · إلغاء = بدون ترحيل`,
    );

    setBulkBusy(true);
    try {
      const result = await workersFetch<BulkSalaryPeriodResult>(
        "/api/workers/salary-periods/bulk",
        {
          method: "POST",
          body: JSON.stringify({
            month: bulkMonth,
            year: bulkYear,
            carryOverUnpaid,
          }),
        },
      );
      await load();
      showToast(
        `تم إنشاء ${result.created.length} فترة · تخطي ${result.skipped.length}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطأ");
    } finally {
      setBulkBusy(false);
    }
  }

  const adminBooting = view === "admin" && loading && !stats;

  return (
    <div className="page page--workers-admin">
      {toast && (
        <div className="toast toast--visible" role="status">
          {toast}
        </div>
      )}

      <header className="page__header">
        <div>
          <p className="eyebrow">إدارة الورشة</p>
          <h1 className="page__title">العمال</h1>
        </div>
        <div className="page__actions">
          <div className="wa-tabs" role="tablist" aria-label="عرض العمال">
            <button
              type="button"
              role="tab"
              aria-selected={view === "admin"}
              className={`wa-tab ${view === "admin" ? "is-active" : ""}`}
              onClick={() => setView("admin")}
            >
              الإدارة
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "pointage"}
              className={`wa-tab ${view === "pointage" ? "is-active" : ""}`}
              onClick={() => setView("pointage")}
            >
              التوقيت
            </button>
          </div>
          {view === "admin" && (
            <>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setBulkOpen((v) => !v)}
              >
                رواتب جماعية
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setFormOpen(true)}
              >
                + عامل جديد
              </button>
            </>
          )}
        </div>
      </header>

      {error && <p className="text-warn">{error}</p>}

      {stats && (
        <section className="stat-strip wa-stat-strip" aria-label="مؤشرات العمال">
          <article className="stat">
            <p className="stat__label">نشطون</p>
            <p className="stat__value">{stats.totalActive}</p>
          </article>
          <article className="stat">
            <p className="stat__label">موظفون</p>
            <p className="stat__value">{stats.salariedCount}</p>
          </article>
          <article className="stat">
            <p className="stat__label">عمال مهمة</p>
            <p className="stat__value">{stats.taskCount}</p>
          </article>
          <article className="stat">
            <p className="stat__label">أرصدة متبقية</p>
            <p className="stat__value font-mono text-warn">
              {formatDA(stats.totalOutstanding)}
            </p>
          </article>
          <article className="stat">
            <p className="stat__label">غير مسدَّدون</p>
            <p className="stat__value">{stats.unpaidWorkers.length}</p>
          </article>
        </section>
      )}

      {view === "pointage" ? (
        <PointageBoard />
      ) : adminBooting ? (
        <p className="muted">جاري التحميل…</p>
      ) : (
        <>
          {bulkOpen && (
            <section className="panel wa-bulk">
              <div className="panel__head">
                <h2>إنشاء رواتب الشهر</h2>
                {stats && stats.missingCurrentMonthCount > 0 && (
                  <span className="badge">
                    {stats.missingCurrentMonthCount} بدون فترة الشهر الحالي
                  </span>
                )}
              </div>
              <div className="pay-form">
                <select
                  value={bulkMonth}
                  onChange={(e) => setBulkMonth(Number(e.target.value))}
                  disabled={bulkBusy}
                >
                  {MONTH_LABELS.slice(1).map((label, i) => (
                    <option key={label} value={i + 1}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={bulkYear}
                  onChange={(e) => setBulkYear(Number(e.target.value))}
                  dir="ltr"
                  min={2000}
                  max={2100}
                  disabled={bulkBusy}
                />
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => void runBulkCreate()}
                  disabled={bulkBusy}
                >
                  {bulkBusy ? "جاري الإنشاء…" : "إنشاء للنشطين"}
                </button>
              </div>
            </section>
          )}

          <div className="workers-admin">
            <aside className="workers-admin__list panel">
              <div className="workers-admin__list-head">
                <h2>قائمة العمال</h2>
                <span className="muted">{filtered.length}</span>
              </div>

              <div className="workers-admin__filters">
                <input
                  className="search"
                  placeholder="بحث…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="wa-tabs" role="tablist" aria-label="تصفية النوع">
                  {(
                    [
                      ["all", "الكل"],
                      ["salaried", "موظف"],
                      ["task", "مهمة"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={typeFilter === value}
                      className={`wa-tab ${typeFilter === value ? "is-active" : ""}`}
                      onClick={() => setTypeFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="wa-tabs" role="tablist" aria-label="تصفية الحالة">
                  {(
                    [
                      ["all", "الكل"],
                      ["active", "نشط"],
                      ["inactive", "معطل"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={activeFilter === value}
                      className={`wa-tab ${activeFilter === value ? "is-active" : ""}`}
                      onClick={() => setActiveFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <ul className="workers-admin__items">
                {filtered.length === 0 && (
                  <li className="muted" style={{ padding: "1rem" }}>
                    لا يوجد عمال مطابقون.
                  </li>
                )}
                {filtered.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      className={`workers-admin__item ${
                        selectedId === w.id ? "is-selected" : ""
                      }`}
                      onClick={() => setSelectedId(w.id)}
                    >
                      <span className="wa-avatar wa-avatar--sm" aria-hidden>
                        {initials(w.fullName)}
                      </span>
                      <span className="workers-admin__item-body">
                        <span className="workers-admin__item-name">{w.fullName}</span>
                        <span className="muted">
                          {WORKER_TYPE_LABELS[w.workerType]} · {w.roleLabel}
                        </span>
                        {w.workerType === "salaried" && w.latestPeriodLabel && (
                          <span className="workers-admin__item-meta muted">
                            {w.latestPeriodLabel}
                            {w.latestPeriodStatus
                              ? ` · ${SALARY_STATUS_LABELS[w.latestPeriodStatus]}`
                              : ""}
                          </span>
                        )}
                      </span>
                      <span
                        className={`workers-admin__item-bal font-mono ${
                          w.remainingBalance > 0 ? "text-warn" : "text-ok"
                        }`}
                      >
                        {formatDA(w.remainingBalance)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            <main className="workers-admin__main">
              <WorkerAdminPanel
                workerId={selectedId}
                onChanged={load}
                onDeleted={(id) => {
                  setSelectedId((current) => (current === id ? null : current));
                }}
              />
            </main>
          </div>
        </>
      )}

      <WorkerForm open={formOpen} onClose={() => setFormOpen(false)} onSubmit={handleCreate} />
    </div>
  );
}
