import { workersFetch } from "@/lib/workers/api";
import {
  getPendingAttendanceCount,
  isBrowserOnline,
  peekPendingOps,
  setPendingOps,
  type PendingOp,
} from "@/lib/workers/offline-attendance";
import type { WorkerAttendance } from "@/lib/workers/types";

let flushing = false;

export type SyncResult = {
  ok: boolean;
  synced: number;
  remaining: number;
  error?: string;
};

async function runOp(op: PendingOp): Promise<void> {
  if (op.type === "upsert") {
    await workersFetch<WorkerAttendance>("/api/workers/attendance", {
      method: "POST",
      body: JSON.stringify({
        workerId: op.workerId,
        workDate: op.workDate,
        status: op.status,
        projectId: op.projectId,
        projectLabel: op.projectLabel,
        note: op.note,
      }),
    });
    return;
  }

  if (op.type === "delete") {
    if (!op.attendanceId) return;
    await workersFetch(`/api/workers/attendance/${op.attendanceId}`, {
      method: "DELETE",
    });
    return;
  }

  await workersFetch("/api/workers/attendance", {
    method: "POST",
    body: JSON.stringify({
      action: "mark_all_present",
      workDate: op.workDate,
      workerIds: op.workerIds,
    }),
  });
}

/** Push queued offline attendance changes to the server. */
export async function flushAttendanceQueue(): Promise<SyncResult> {
  if (flushing) {
    return {
      ok: true,
      synced: 0,
      remaining: getPendingAttendanceCount(),
    };
  }
  if (!isBrowserOnline()) {
    return {
      ok: false,
      synced: 0,
      remaining: getPendingAttendanceCount(),
      error: "offline",
    };
  }

  flushing = true;
  let synced = 0;

  try {
    const queue = peekPendingOps();
    const remaining: PendingOp[] = [];

    for (let i = 0; i < queue.length; i += 1) {
      const op = queue[i];
      try {
        await runOp(op);
        synced += 1;
      } catch (err) {
        // Keep failed + following ops; stop to preserve order.
        remaining.push(...queue.slice(i));
        setPendingOps(remaining);
        return {
          ok: false,
          synced,
          remaining: remaining.length,
          error: err instanceof Error ? err.message : "تعذّر المزامنة",
        };
      }
    }

    setPendingOps([]);
    return { ok: true, synced, remaining: 0 };
  } finally {
    flushing = false;
  }
}
