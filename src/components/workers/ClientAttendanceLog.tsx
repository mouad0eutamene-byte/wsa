"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate } from "@/lib/format";
import { workersFetch } from "@/lib/workers/api";
import { ATTENDANCE_STATUS_LABELS } from "@/lib/workers/labels";
import type { WorkerAttendance } from "@/lib/workers/types";

export function ClientAttendanceLog({ projectId }: { projectId: string }) {
  const [rows, setRows] = useState<WorkerAttendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await workersFetch<WorkerAttendance[]>(
        `/api/workers/attendance?projectId=${encodeURIComponent(projectId)}&limit=40`,
      );
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر التحميل");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="panel">
      <div className="panel__head">
        <h2>زيارات العمال (التوقيت)</h2>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => void load()}>
          تحديث
        </button>
      </div>
      {loading && <p className="muted">جاري التحميل…</p>}
      {error && <p className="text-warn">{error}</p>}
      {!loading && !error && rows.length === 0 && (
        <p className="muted">لا توجد زيارات مسجّلة لهذا الزبون بعد.</p>
      )}
      {rows.length > 0 && (
        <ul className="wa-client-visits">
          {rows.map((row) => (
            <li key={row.id}>
              <div>
                <strong>{row.workerName || "عامل"}</strong>
                <span className="muted">
                  {" "}
                  · {formatDate(row.workDate)} ·{" "}
                  {ATTENDANCE_STATUS_LABELS[row.status]}
                </span>
                {row.note ? <p className="muted">{row.note}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
