"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatDate, todayISO } from "@/lib/format";
import { workersFetch } from "@/lib/workers/api";
import {
  ATTENDANCE_STATUS_LABELS,
  MONTH_LABELS,
  WORKER_TYPE_LABELS,
} from "@/lib/workers/labels";
import {
  cacheAttendanceBoard,
  cacheAttendanceMonth,
  enqueueAttendanceDelete,
  enqueueAttendanceUpsert,
  enqueueMarkAllPresent,
  getCachedAttendanceBoard,
  getCachedAttendanceMonth,
  getPendingAttendanceCount,
  isBrowserOnline,
  overlayPendingOnBoard,
  overlayPendingOnMonth,
  type BoardPayload,
  type MonthPayload,
} from "@/lib/workers/offline-attendance";
import { flushAttendanceQueue } from "@/lib/workers/sync-attendance";
import type {
  AttendanceStatus,
  Worker,
  WorkerAttendance,
} from "@/lib/workers/types";

const STATUS_OPTIONS: AttendanceStatus[] = [
  "present",
  "absent",
  "half_day",
  "holiday",
];

const WEEKDAYS_AR = ["أحد", "إثن", "ثلا", "أرب", "خمي", "جمع", "سبت"];

type Mode = "today" | "calendar";

function isNetworkFailure(err: unknown): boolean {
  if (!isBrowserOnline()) return true;
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("load failed")
  );
}

function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function toISO(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function buildMonthCells(year: number, month: number): Array<number | null> {
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export function PointageBoard() {
  const { orders, ready } = useApp();
  const now = new Date();

  const [mode, setMode] = useState<Mode>("today");
  const [date, setDate] = useState(todayISO());
  const [board, setBoard] = useState<BoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [clientQuery, setClientQuery] = useState("");
  const [workerQuery, setWorkerQuery] = useState("");

  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [monthData, setMonthData] = useState<MonthPayload | null>(null);
  const [monthLoading, setMonthLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayNote, setDayNote] = useState("");
  const [offlineMode, setOfflineMode] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3200);
  }, []);

  const refreshPendingCount = useCallback(() => {
    setPendingCount(getPendingAttendanceCount());
  }, []);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (!isBrowserOnline()) {
        const cached = getCachedAttendanceBoard(date);
        if (!cached) {
          setError("لا توجد نسخة محلية لهذا اليوم — اتصل بالإنترنت أولاً");
          setBoard(null);
          setOfflineMode(true);
          return;
        }
        const data = overlayPendingOnBoard(cached);
        setBoard(data);
        setOfflineMode(true);
        setSelectedWorkerId((current) => {
          if (current && data.rows.some((r) => r.worker.id === current)) {
            return current;
          }
          return data.rows[0]?.worker.id ?? null;
        });
        return;
      }

      const data = await workersFetch<BoardPayload>(
        `/api/workers/attendance?date=${encodeURIComponent(date)}`,
      );
      const merged = overlayPendingOnBoard(data);
      cacheAttendanceBoard(merged);
      setBoard(merged);
      setOfflineMode(false);
      setSelectedWorkerId((current) => {
        if (current && merged.rows.some((r) => r.worker.id === current)) {
          return current;
        }
        return merged.rows[0]?.worker.id ?? null;
      });
    } catch (err) {
      const cached = getCachedAttendanceBoard(date);
      if (cached && isNetworkFailure(err)) {
        const data = overlayPendingOnBoard(cached);
        setBoard(data);
        setOfflineMode(true);
        setError("");
        setSelectedWorkerId((current) => {
          if (current && data.rows.some((r) => r.worker.id === current)) {
            return current;
          }
          return data.rows[0]?.worker.id ?? null;
        });
        showToast("وضع عدم الاتصال — تم فتح النسخة المحلية");
      } else {
        setError(err instanceof Error ? err.message : "تعذّر التحميل");
        setBoard(null);
      }
    } finally {
      setLoading(false);
      refreshPendingCount();
    }
  }, [date, refreshPendingCount, showToast]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  const loadMonth = useCallback(async () => {
    if (!selectedWorkerId) {
      setMonthData(null);
      return;
    }
    setMonthLoading(true);
    try {
      if (!isBrowserOnline()) {
        const cached = getCachedAttendanceMonth(
          selectedWorkerId,
          calYear,
          calMonth,
        );
        if (!cached) {
          showToast("لا توجد نسخة محلية لهذا الشهر");
          setMonthData(null);
          setOfflineMode(true);
          return;
        }
        setMonthData(
          overlayPendingOnMonth(selectedWorkerId, calYear, calMonth, cached),
        );
        setOfflineMode(true);
        return;
      }

      const data = await workersFetch<MonthPayload>(
        `/api/workers/${selectedWorkerId}/attendance?month=${calMonth}&year=${calYear}`,
      );
      const merged = overlayPendingOnMonth(
        selectedWorkerId,
        calYear,
        calMonth,
        data,
      );
      cacheAttendanceMonth(selectedWorkerId, calYear, calMonth, merged);
      setMonthData(merged);
      setOfflineMode(false);
    } catch (err) {
      const cached = getCachedAttendanceMonth(
        selectedWorkerId,
        calYear,
        calMonth,
      );
      if (cached && isNetworkFailure(err)) {
        setMonthData(
          overlayPendingOnMonth(selectedWorkerId, calYear, calMonth, cached),
        );
        setOfflineMode(true);
        showToast("وضع عدم الاتصال — تم فتح الشهر المحلي");
      } else {
        showToast(err instanceof Error ? err.message : "تعذّر تحميل الشهر");
        setMonthData(null);
      }
    } finally {
      setMonthLoading(false);
      refreshPendingCount();
    }
  }, [selectedWorkerId, calMonth, calYear, showToast, refreshPendingCount]);

  useEffect(() => {
    if (mode !== "calendar") return;
    void loadMonth();
  }, [mode, loadMonth]);

  useEffect(() => {
    refreshPendingCount();

    const onOnline = () => {
      void (async () => {
        const result = await flushAttendanceQueue();
        refreshPendingCount();
        if (result.synced > 0) {
          showToast(`تمت مزامنة ${result.synced} تغيير حضور`);
          await loadBoard();
          if (mode === "calendar") await loadMonth();
        } else if (result.ok) {
          setOfflineMode(false);
          await loadBoard();
          if (mode === "calendar") await loadMonth();
        } else if (result.error && result.error !== "offline") {
          showToast(result.error);
        }
      })();
    };

    const onOffline = () => {
      setOfflineMode(true);
      refreshPendingCount();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [loadBoard, loadMonth, mode, refreshPendingCount, showToast]);

  useEffect(() => {
    if (!selectedDay || !monthData) {
      setDayNote("");
      return;
    }
    const rec = monthData.records.find((r) => r.workDate === selectedDay);
    setDayNote(rec?.note ?? "");
  }, [selectedDay, monthData]);

  const workers = useMemo(
    () => (board?.rows ?? []).map((r) => r.worker),
    [board],
  );

  const filteredWorkers = useMemo(() => {
    const q = workerQuery.trim().toLowerCase();
    if (!q) return workers;
    return workers.filter(
      (w) =>
        w.fullName.toLowerCase().includes(q) ||
        w.phone.includes(q) ||
        (w.position ?? "").toLowerCase().includes(q) ||
        (w.specialty ?? "").toLowerCase().includes(q),
    );
  }, [workers, workerQuery]);

  const selectedWorker: Worker | null = useMemo(
    () => workers.find((w) => w.id === selectedWorkerId) ?? null,
    [workers, selectedWorkerId],
  );

  const recordsByDate = useMemo(() => {
    const map = new Map<string, WorkerAttendance>();
    for (const r of monthData?.records ?? []) map.set(r.workDate, r);
    return map;
  }, [monthData]);

  const selectedRecord = selectedDay
    ? (recordsByDate.get(selectedDay) ?? null)
    : null;

  const clientOptions = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    const list = orders
      .slice()
      .sort((a, b) => a.clientName.localeCompare(b.clientName, "ar"));
    if (!q) return list.slice(0, 80);
    return list
      .filter(
        (o) =>
          o.clientName.toLowerCase().includes(q) ||
          o.invoiceNumber.toLowerCase().includes(q) ||
          o.phone.includes(q),
      )
      .slice(0, 80);
  }, [orders, clientQuery]);

  const counts = useMemo(() => {
    const rows = board?.rows ?? [];
    let present = 0;
    let absent = 0;
    let half = 0;
    let holiday = 0;
    let unmarked = 0;
    for (const row of rows) {
      if (!row.attendance) {
        unmarked += 1;
        continue;
      }
      if (row.attendance.status === "present") present += 1;
      else if (row.attendance.status === "absent") absent += 1;
      else if (row.attendance.status === "half_day") half += 1;
      else holiday += 1;
    }
    return { present, absent, half, holiday, unmarked, total: rows.length };
  }, [board]);

  const monthCells = useMemo(
    () => buildMonthCells(calYear, calMonth),
    [calYear, calMonth],
  );

  function shiftMonth(delta: number) {
    const d = new Date(calYear, calMonth - 1 + delta, 1);
    setCalMonth(d.getMonth() + 1);
    setCalYear(d.getFullYear());
    setSelectedDay(null);
  }

  function patchBoardRow(workerId: string, attendance: WorkerAttendance | null) {
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        rows: prev.rows.map((r) =>
          r.worker.id === workerId ? { ...r, attendance } : r,
        ),
      };
    });
  }

  function patchMonthRecord(saved: WorkerAttendance) {
    setMonthData((prev) => {
      if (!prev) return prev;
      const exists = prev.records.some((r) => r.id === saved.id);
      const records = exists
        ? prev.records.map((r) => (r.id === saved.id ? saved : r))
        : [...prev.records.filter((r) => r.workDate !== saved.workDate), saved];
      const summary = {
        present: 0,
        absent: 0,
        halfDay: 0,
        holiday: 0,
        total: records.length,
      };
      for (const row of records) {
        if (row.status === "present") summary.present += 1;
        else if (row.status === "absent") summary.absent += 1;
        else if (row.status === "half_day") summary.halfDay += 1;
        else if (row.status === "holiday") summary.holiday += 1;
      }
      return { summary, records };
    });
  }

  function applyLocalUpsert(input: {
    workerId: string;
    workDate: string;
    status: AttendanceStatus;
    projectId?: string | null;
    projectLabel?: string;
    note?: string;
  }): WorkerAttendance {
    const previousBoard = board?.rows.find((r) => r.worker.id === input.workerId)
      ?.attendance;
    const previousMonth =
      input.workerId === selectedWorkerId
        ? (monthData?.records.find((r) => r.workDate === input.workDate) ?? null)
        : null;
    const previous = previousBoard ?? previousMonth ?? null;
    const workerName =
      board?.rows.find((r) => r.worker.id === input.workerId)?.worker.fullName ??
      selectedWorker?.fullName;

    const saved = enqueueAttendanceUpsert({
      ...input,
      previous,
      workerName,
    });
    if (input.workDate === date) patchBoardRow(input.workerId, saved);
    if (
      input.workerId === selectedWorkerId &&
      input.workDate.startsWith(
        `${calYear}-${String(calMonth).padStart(2, "0")}`,
      )
    ) {
      patchMonthRecord(saved);
    }
    setOfflineMode(true);
    refreshPendingCount();
    return saved;
  }

  async function upsertDay(input: {
    workerId: string;
    workDate: string;
    status: AttendanceStatus;
    projectId?: string | null;
    projectLabel?: string;
    note?: string;
  }) {
    const key = `${input.workerId}:${input.workDate}`;
    setBusyKey(key);
    try {
      if (!isBrowserOnline()) {
        const saved = applyLocalUpsert(input);
        showToast("حُفظ محلياً — سيُزامَن عند عودة الاتصال");
        return saved;
      }

      const saved = await workersFetch<WorkerAttendance>(
        "/api/workers/attendance",
        {
          method: "POST",
          body: JSON.stringify({
            workerId: input.workerId,
            workDate: input.workDate,
            status: input.status,
            projectId: input.projectId ?? null,
            projectLabel: input.projectLabel ?? "",
            note: input.note ?? "",
          }),
        },
      );
      if (input.workDate === date) {
        patchBoardRow(input.workerId, saved);
        if (board) {
          cacheAttendanceBoard({
            date,
            rows: board.rows.map((r) =>
              r.worker.id === input.workerId ? { ...r, attendance: saved } : r,
            ),
          });
        }
      }
      if (
        input.workerId === selectedWorkerId &&
        input.workDate.startsWith(
          `${calYear}-${String(calMonth).padStart(2, "0")}`,
        )
      ) {
        patchMonthRecord(saved);
      }
      return saved;
    } catch (err) {
      if (isNetworkFailure(err)) {
        const saved = applyLocalUpsert(input);
        showToast("حُفظ محلياً — سيُزامَن عند عودة الاتصال");
        return saved;
      }
      showToast(err instanceof Error ? err.message : "خطأ");
      return null;
    } finally {
      setBusyKey("");
    }
  }

  async function setTodayStatus(workerId: string, status: AttendanceStatus) {
    const row = board?.rows.find((r) => r.worker.id === workerId);
    if (!row) return;
    await upsertDay({
      workerId,
      workDate: date,
      status,
      projectId: row.attendance?.projectId ?? null,
      projectLabel: row.attendance?.projectLabel ?? "",
      note: row.attendance?.note ?? "",
    });
  }

  async function setTodayClient(workerId: string, projectId: string) {
    const row = board?.rows.find((r) => r.worker.id === workerId);
    if (!row) return;
    const order = orders.find((o) => o.id === projectId);
    await upsertDay({
      workerId,
      workDate: date,
      status: row.attendance?.status ?? "present",
      projectId: projectId || null,
      projectLabel: order
        ? `${order.clientName} · ${order.invoiceNumber}`
        : "",
      note: row.attendance?.note ?? "",
    });
  }

  async function clearToday(workerId: string) {
    const row = board?.rows.find((r) => r.worker.id === workerId);
    if (!row?.attendance) return;
    const key = `${workerId}:clear`;
    setBusyKey(key);
    try {
      if (!isBrowserOnline()) {
        enqueueAttendanceDelete({
          workerId,
          workDate: date,
          attendanceId: row.attendance.id,
        });
        patchBoardRow(workerId, null);
        setOfflineMode(true);
        refreshPendingCount();
        showToast("حُذف محلياً — سيُزامَن عند عودة الاتصال");
        return;
      }

      await workersFetch(`/api/workers/attendance/${row.attendance.id}`, {
        method: "DELETE",
      });
      patchBoardRow(workerId, null);
      if (board) {
        cacheAttendanceBoard({
          date,
          rows: board.rows.map((r) =>
            r.worker.id === workerId ? { ...r, attendance: null } : r,
          ),
        });
      }
    } catch (err) {
      if (isNetworkFailure(err)) {
        enqueueAttendanceDelete({
          workerId,
          workDate: date,
          attendanceId: row.attendance.id,
        });
        patchBoardRow(workerId, null);
        setOfflineMode(true);
        refreshPendingCount();
        showToast("حُذف محلياً — سيُزامَن عند عودة الاتصال");
      } else {
        showToast(err instanceof Error ? err.message : "خطأ");
      }
    } finally {
      setBusyKey("");
    }
  }

  async function setCalendarStatus(status: AttendanceStatus) {
    if (!selectedWorkerId || !selectedDay) return;
    await upsertDay({
      workerId: selectedWorkerId,
      workDate: selectedDay,
      status,
      projectId: selectedRecord?.projectId ?? null,
      projectLabel: selectedRecord?.projectLabel ?? "",
      note: dayNote.trim(),
    });
  }

  async function setCalendarClient(projectId: string) {
    if (!selectedWorkerId || !selectedDay) return;
    const order = orders.find((o) => o.id === projectId);
    await upsertDay({
      workerId: selectedWorkerId,
      workDate: selectedDay,
      status: selectedRecord?.status ?? "present",
      projectId: projectId || null,
      projectLabel: order
        ? `${order.clientName} · ${order.invoiceNumber}`
        : "",
      note: dayNote.trim(),
    });
  }

  async function saveCalendarNote() {
    if (!selectedWorkerId || !selectedDay || !selectedRecord) return;
    const next = dayNote.trim();
    if (next === (selectedRecord.note ?? "")) return;
    await upsertDay({
      workerId: selectedWorkerId,
      workDate: selectedDay,
      status: selectedRecord.status,
      projectId: selectedRecord.projectId ?? null,
      projectLabel: selectedRecord.projectLabel ?? "",
      note: next,
    });
  }

  async function clearCalendarDay() {
    if (!selectedWorkerId || !selectedDay || !selectedRecord) return;
    const key = `${selectedWorkerId}:${selectedDay}:clear`;
    setBusyKey(key);
    try {
      const runLocalDelete = () => {
        enqueueAttendanceDelete({
          workerId: selectedWorkerId,
          workDate: selectedDay,
          attendanceId: selectedRecord.id,
        });
        setMonthData((prev) => {
          if (!prev) return prev;
          const records = prev.records.filter(
            (r) => r.id !== selectedRecord.id && r.workDate !== selectedDay,
          );
          const summary = {
            present: 0,
            absent: 0,
            halfDay: 0,
            holiday: 0,
            total: records.length,
          };
          for (const row of records) {
            if (row.status === "present") summary.present += 1;
            else if (row.status === "absent") summary.absent += 1;
            else if (row.status === "half_day") summary.halfDay += 1;
            else if (row.status === "holiday") summary.holiday += 1;
          }
          return { summary, records };
        });
        if (selectedDay === date) patchBoardRow(selectedWorkerId, null);
        setDayNote("");
        setOfflineMode(true);
        refreshPendingCount();
        showToast("حُذف محلياً — سيُزامَن عند عودة الاتصال");
      };

      if (!isBrowserOnline()) {
        runLocalDelete();
        return;
      }

      await workersFetch(`/api/workers/attendance/${selectedRecord.id}`, {
        method: "DELETE",
      });
      setMonthData((prev) => {
        if (!prev) return prev;
        const records = prev.records.filter((r) => r.id !== selectedRecord.id);
        const summary = {
          present: 0,
          absent: 0,
          halfDay: 0,
          holiday: 0,
          total: records.length,
        };
        for (const row of records) {
          if (row.status === "present") summary.present += 1;
          else if (row.status === "absent") summary.absent += 1;
          else if (row.status === "half_day") summary.halfDay += 1;
          else if (row.status === "holiday") summary.holiday += 1;
        }
        return { summary, records };
      });
      if (selectedDay === date) patchBoardRow(selectedWorkerId, null);
      setDayNote("");
    } catch (err) {
      if (isNetworkFailure(err)) {
        enqueueAttendanceDelete({
          workerId: selectedWorkerId,
          workDate: selectedDay,
          attendanceId: selectedRecord.id,
        });
        setMonthData((prev) => {
          if (!prev) return prev;
          const records = prev.records.filter(
            (r) => r.id !== selectedRecord.id && r.workDate !== selectedDay,
          );
          const summary = {
            present: 0,
            absent: 0,
            halfDay: 0,
            holiday: 0,
            total: records.length,
          };
          for (const row of records) {
            if (row.status === "present") summary.present += 1;
            else if (row.status === "absent") summary.absent += 1;
            else if (row.status === "half_day") summary.halfDay += 1;
            else if (row.status === "holiday") summary.holiday += 1;
          }
          return { summary, records };
        });
        if (selectedDay === date) patchBoardRow(selectedWorkerId, null);
        setDayNote("");
        setOfflineMode(true);
        refreshPendingCount();
        showToast("حُذف محلياً — سيُزامَن عند عودة الاتصال");
      } else {
        showToast(err instanceof Error ? err.message : "خطأ");
      }
    } finally {
      setBusyKey("");
    }
  }

  async function markAllPresent() {
    setBusyKey("bulk");
    try {
      if (!isBrowserOnline()) {
        if (!board) return;
        const result = enqueueMarkAllPresent({
          workDate: date,
          rows: board.rows,
        });
        setBoard(result.board);
        setOfflineMode(true);
        refreshPendingCount();
        showToast(
          `حُفظ محلياً: حضور ${result.updated} عامل — سيُزامَن لاحقاً`,
        );
        return;
      }

      const result = await workersFetch<{ updated: number }>(
        "/api/workers/attendance",
        {
          method: "POST",
          body: JSON.stringify({ action: "mark_all_present", workDate: date }),
        },
      );
      await loadBoard();
      showToast(`تم تسجيل حضور ${result.updated} عامل`);
    } catch (err) {
      if (isNetworkFailure(err) && board) {
        const result = enqueueMarkAllPresent({
          workDate: date,
          rows: board.rows,
        });
        setBoard(result.board);
        setOfflineMode(true);
        refreshPendingCount();
        showToast(
          `حُفظ محلياً: حضور ${result.updated} عامل — سيُزامَن لاحقاً`,
        );
      } else {
        showToast(err instanceof Error ? err.message : "خطأ");
      }
    } finally {
      setBusyKey("");
    }
  }

  const dayBusy =
    !!selectedWorkerId &&
    !!selectedDay &&
    busyKey.startsWith(`${selectedWorkerId}:${selectedDay}`);

  return (
    <section className="panel wa-pointage">
      {toast && (
        <div className="toast toast--visible" role="status">
          {toast}
        </div>
      )}

      {(offlineMode || pendingCount > 0) && (
        <p
          className="muted"
          style={{
            margin: "0 0 0.75rem",
            padding: "0.55rem 0.75rem",
            borderRadius: "8px",
            background: "rgba(196, 92, 22, 0.12)",
            color: "#8a5a10",
            fontWeight: 600,
          }}
          role="status"
        >
          {offlineMode
            ? "وضع عدم الاتصال — التعديلات تُحفظ على هذا الجهاز"
            : "متصل"}
          {pendingCount > 0
            ? ` · ${pendingCount} تغيير بانتظار المزامنة`
            : ""}
        </p>
      )}

      <div className="panel__head wa-pointage__head">
        <div>
          <h2>التوقيت</h2>
          <p className="muted">تسجيل يومي سريع أو تقويم شهري لكل عامل</p>
        </div>
        <div className="wa-tabs" role="tablist" aria-label="وضع التوقيت">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "today"}
            className={`wa-tab ${mode === "today" ? "is-active" : ""}`}
            onClick={() => setMode("today")}
          >
            اليوم
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "calendar"}
            className={`wa-tab ${mode === "calendar" ? "is-active" : ""}`}
            onClick={() => setMode("calendar")}
          >
            تقويم العامل
          </button>
        </div>
      </div>

      {error && <p className="text-warn">{error}</p>}
      {loading && !board && <p className="muted">جاري التحميل…</p>}

      {mode === "today" && board && (
        <>
          <div className="wa-pointage__toolbar">
            <div className="wa-pointage__date-nav">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setDate((d) => shiftDate(d, -1))}
              >
                السابق
              </button>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                dir="ltr"
              />
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setDate((d) => shiftDate(d, 1))}
              >
                التالي
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setDate(todayISO())}
              >
                اليوم
              </button>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => void markAllPresent()}
              disabled={busyKey === "bulk" || loading}
            >
              تسجيل الكل حاضر
            </button>
          </div>

          <div className="wa-pointage__counts" aria-label="ملخص اليوم">
            <span className="wa-pointage__pill wa-pointage__pill--present">
              حاضر {counts.present}
            </span>
            <span className="wa-pointage__pill wa-pointage__pill--absent">
              غائب {counts.absent}
            </span>
            <span className="wa-pointage__pill">نصف يوم {counts.half}</span>
            <span className="wa-pointage__pill">عطلة {counts.holiday}</span>
            <span className="wa-pointage__pill wa-pointage__pill--muted">
              بدون تسجيل {counts.unmarked}
            </span>
          </div>

          <ul className="wa-pointage__cards">
            {board.rows.length === 0 && (
              <li className="muted">لا يوجد عمال نشطون. أضف عمالاً أولاً.</li>
            )}
            {board.rows.map(({ worker, attendance }) => {
              const rowBusy = busyKey.startsWith(worker.id);
              return (
                <li
                  key={worker.id}
                  className={`wa-pointage__card ${
                    attendance
                      ? `wa-pointage__card--${attendance.status}`
                      : ""
                  }`}
                >
                  <div className="wa-pointage__card-top">
                    <span className="wa-avatar wa-avatar--sm" aria-hidden>
                      {initials(worker.fullName)}
                    </span>
                    <div className="wa-pointage__worker">
                      <strong>{worker.fullName}</strong>
                      <span className="muted">
                        {WORKER_TYPE_LABELS[worker.workerType]}
                        {!worker.isActive ? " · معطل" : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        setSelectedWorkerId(worker.id);
                        const [y, m] = date.split("-").map(Number);
                        if (y && m) {
                          setCalYear(y);
                          setCalMonth(m);
                        }
                        setSelectedDay(date);
                        setMode("calendar");
                      }}
                    >
                      التقويم
                    </button>
                  </div>

                  <div className="wa-pointage__statuses" role="group">
                    {STATUS_OPTIONS.map((status) => (
                      <button
                        key={status}
                        type="button"
                        className={`wa-pointage__status ${
                          attendance?.status === status ? "is-active" : ""
                        }`}
                        disabled={rowBusy}
                        onClick={() => void setTodayStatus(worker.id, status)}
                      >
                        {ATTENDANCE_STATUS_LABELS[status]}
                      </button>
                    ))}
                  </div>

                  <div className="wa-pointage__card-meta">
                    <select
                      value={attendance?.projectId ?? ""}
                      disabled={rowBusy || !ready}
                      onChange={(e) =>
                        void setTodayClient(worker.id, e.target.value)
                      }
                    >
                      <option value="">— بدون زبون —</option>
                      {attendance?.projectId &&
                        !clientOptions.some(
                          (o) => o.id === attendance.projectId,
                        ) && (
                          <option value={attendance.projectId}>
                            {attendance.projectLabel || attendance.projectId}
                          </option>
                        )}
                      {clientOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.clientName} · {o.invoiceNumber}
                        </option>
                      ))}
                    </select>
                    {attendance && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={rowBusy}
                        onClick={() => void clearToday(worker.id)}
                      >
                        مسح
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <p className="muted wa-pointage__foot">
            يوم {formatDate(date)} · {counts.total} عامل
          </p>
        </>
      )}

      {mode === "calendar" && board && (
        <div className="wa-pointage__calendar-layout">
          <aside className="wa-pointage__worker-rail">
            <input
              className="search"
              placeholder="بحث عن عامل…"
              value={workerQuery}
              onChange={(e) => setWorkerQuery(e.target.value)}
            />
            <ul className="wa-pointage__worker-list">
              {filteredWorkers.length === 0 && (
                <li className="muted" style={{ padding: "0.75rem" }}>
                  لا يوجد عمال.
                </li>
              )}
              {filteredWorkers.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    className={`wa-pointage__worker-item ${
                      selectedWorkerId === w.id ? "is-selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedWorkerId(w.id);
                      setSelectedDay(null);
                    }}
                  >
                    <span className="wa-avatar wa-avatar--sm" aria-hidden>
                      {initials(w.fullName)}
                    </span>
                    <span className="wa-pointage__worker">
                      <strong>{w.fullName}</strong>
                      <span className="muted">
                        {WORKER_TYPE_LABELS[w.workerType]}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <div className="wa-pointage__calendar-main">
            {!selectedWorker ? (
              <p className="muted">اختر عاملاً لعرض تقويم الشهر.</p>
            ) : (
              <>
                <div className="wa-pointage__cal-head">
                  <div>
                    <h3>{selectedWorker.fullName}</h3>
                    <p className="muted">
                      {WORKER_TYPE_LABELS[selectedWorker.workerType]}
                    </p>
                  </div>
                  <div className="wa-pointage__date-nav">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => shiftMonth(-1)}
                    >
                      السابق
                    </button>
                    <strong dir="rtl">
                      {MONTH_LABELS[calMonth]} {calYear}
                    </strong>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => shiftMonth(1)}
                    >
                      التالي
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        const t = new Date();
                        setCalMonth(t.getMonth() + 1);
                        setCalYear(t.getFullYear());
                        setSelectedDay(todayISO());
                      }}
                    >
                      هذا الشهر
                    </button>
                  </div>
                </div>

                {monthData && (
                  <div className="wa-pointage__counts" aria-label="ملخص الشهر">
                    <span className="wa-pointage__pill wa-pointage__pill--present">
                      حاضر {monthData.summary.present}
                    </span>
                    <span className="wa-pointage__pill wa-pointage__pill--absent">
                      غائب {monthData.summary.absent}
                    </span>
                    <span className="wa-pointage__pill">
                      نصف يوم {monthData.summary.halfDay}
                    </span>
                    <span className="wa-pointage__pill">
                      عطلة {monthData.summary.holiday}
                    </span>
                    <span className="wa-pointage__pill wa-pointage__pill--muted">
                      مسجّل {monthData.summary.total}
                    </span>
                  </div>
                )}

                {monthLoading && !monthData && (
                  <p className="muted">جاري تحميل الشهر…</p>
                )}

                <div className="wa-pointage__cal-grid" role="grid">
                  {WEEKDAYS_AR.map((label) => (
                    <div key={label} className="wa-pointage__cal-dow">
                      {label}
                    </div>
                  ))}
                  {monthCells.map((day, idx) => {
                    if (day == null) {
                      return (
                        <div
                          key={`e-${idx}`}
                          className="wa-pointage__cal-cell is-empty"
                        />
                      );
                    }
                    const iso = toISO(calYear, calMonth, day);
                    const rec = recordsByDate.get(iso);
                    const isToday = iso === todayISO();
                    const isSelected = iso === selectedDay;
                    return (
                      <button
                        key={iso}
                        type="button"
                        className={[
                          "wa-pointage__cal-cell",
                          rec ? `is-${rec.status}` : "",
                          isToday ? "is-today" : "",
                          isSelected ? "is-selected" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => setSelectedDay(iso)}
                      >
                        <span className="wa-pointage__cal-daynum">{day}</span>
                        {rec && (
                          <span className="wa-pointage__cal-mark">
                            {ATTENDANCE_STATUS_LABELS[rec.status].slice(0, 1)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="wa-pointage__legend" aria-hidden>
                  <span className="wa-pointage__legend-item is-present">
                    حاضر
                  </span>
                  <span className="wa-pointage__legend-item is-absent">
                    غائب
                  </span>
                  <span className="wa-pointage__legend-item is-half_day">
                    نصف
                  </span>
                  <span className="wa-pointage__legend-item is-holiday">
                    عطلة
                  </span>
                </div>

                {selectedDay && (
                  <div className="wa-pointage__day-bar" role="region">
                    <div className="wa-pointage__day-bar-head">
                      <div>
                        <strong>{formatDate(selectedDay)}</strong>
                        <p className="muted">
                          {selectedRecord
                            ? ATTENDANCE_STATUS_LABELS[selectedRecord.status]
                            : "بدون تسجيل — اختر حالة"}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => setSelectedDay(null)}
                      >
                        إغلاق
                      </button>
                    </div>

                    <div className="wa-pointage__statuses" role="group">
                      {STATUS_OPTIONS.map((status) => (
                        <button
                          key={status}
                          type="button"
                          className={`wa-pointage__status ${
                            selectedRecord?.status === status ? "is-active" : ""
                          }`}
                          disabled={dayBusy}
                          onClick={() => void setCalendarStatus(status)}
                        >
                          {ATTENDANCE_STATUS_LABELS[status]}
                        </button>
                      ))}
                    </div>

                    <div className="wa-pointage__day-bar-fields">
                      <input
                        className="search"
                        placeholder="تصفية الزبائن…"
                        value={clientQuery}
                        onChange={(e) => setClientQuery(e.target.value)}
                        disabled={!ready}
                      />
                      <select
                        value={selectedRecord?.projectId ?? ""}
                        disabled={dayBusy || !ready}
                        onChange={(e) =>
                          void setCalendarClient(e.target.value)
                        }
                      >
                        <option value="">— بدون زبون —</option>
                        {selectedRecord?.projectId &&
                          !clientOptions.some(
                            (o) => o.id === selectedRecord.projectId,
                          ) && (
                            <option value={selectedRecord.projectId}>
                              {selectedRecord.projectLabel ||
                                selectedRecord.projectId}
                            </option>
                          )}
                        {clientOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.clientName} · {o.invoiceNumber}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={dayNote}
                        placeholder="ملاحظة (قياس / تركيب…)"
                        disabled={dayBusy || !selectedRecord}
                        onChange={(e) => setDayNote(e.target.value)}
                        onBlur={() => void saveCalendarNote()}
                      />
                    </div>

                    <div className="wa-pointage__day-bar-actions">
                      {selectedRecord?.projectId && (
                        <Link
                          href={`/clients/${selectedRecord.projectId}`}
                          className="link"
                        >
                          فتح الزبون
                        </Link>
                      )}
                      {selectedRecord && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          disabled={dayBusy}
                          onClick={() => void clearCalendarDay()}
                        >
                          مسح اليوم
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
