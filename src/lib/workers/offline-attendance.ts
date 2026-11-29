import type {
  AttendanceDayBoardRow,
  AttendanceMonthSummary,
  AttendanceStatus,
  Worker,
  WorkerAttendance,
} from "@/lib/workers/types";

const STORAGE_KEY = "asa-attendance-offline-v1";
export const ATTENDANCE_OFFLINE_EVENT = "asa-attendance-offline-change";

export type BoardPayload = {
  date: string;
  rows: AttendanceDayBoardRow[];
};

export type MonthPayload = {
  summary: AttendanceMonthSummary;
  records: WorkerAttendance[];
};

export type PendingUpsert = {
  type: "upsert";
  workerId: string;
  workDate: string;
  status: AttendanceStatus;
  projectId: string | null;
  projectLabel: string;
  note: string;
  localId: string;
  updatedAt: string;
};

export type PendingDelete = {
  type: "delete";
  workerId: string;
  workDate: string;
  /** Server UUID when known; omit/null for never-synced local rows. */
  attendanceId: string | null;
  updatedAt: string;
};

export type PendingBulk = {
  type: "mark_all_present";
  workDate: string;
  workerIds?: string[];
  updatedAt: string;
};

export type PendingOp = PendingUpsert | PendingDelete | PendingBulk;

type OfflineStore = {
  boards: Record<string, BoardPayload>;
  months: Record<string, MonthPayload>;
  pending: PendingOp[];
  updatedAt: string;
};

function emptyStore(): OfflineStore {
  return { boards: {}, months: {}, pending: [], updatedAt: new Date().toISOString() };
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function readStore(): OfflineStore {
  if (!canUseStorage()) return emptyStore();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<OfflineStore>;
    return {
      boards: parsed.boards ?? {},
      months: parsed.months ?? {},
      pending: Array.isArray(parsed.pending) ? parsed.pending : [],
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: OfflineStore): void {
  if (!canUseStorage()) return;
  const next = { ...store, updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(
    new CustomEvent(ATTENDANCE_OFFLINE_EVENT, {
      detail: { pendingCount: next.pending.length },
    }),
  );
}

function dayKey(workerId: string, workDate: string): string {
  return `${workerId}:${workDate}`;
}

function monthKey(workerId: string, year: number, month: number): string {
  return `${workerId}:${year}-${String(month).padStart(2, "0")}`;
}

function isLocalId(id: string | null | undefined): boolean {
  return !!id && id.startsWith("local_");
}

export function makeLocalAttendanceId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `local_${crypto.randomUUID()}`;
  }
  return `local_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

export function getPendingAttendanceCount(): number {
  return readStore().pending.length;
}

export function cacheAttendanceBoard(board: BoardPayload): void {
  const store = readStore();
  store.boards[board.date] = board;
  writeStore(store);
}

export function getCachedAttendanceBoard(date: string): BoardPayload | null {
  return readStore().boards[date] ?? null;
}

export function cacheAttendanceMonth(
  workerId: string,
  year: number,
  month: number,
  payload: MonthPayload,
): void {
  const store = readStore();
  store.months[monthKey(workerId, year, month)] = payload;
  writeStore(store);
}

export function getCachedAttendanceMonth(
  workerId: string,
  year: number,
  month: number,
): MonthPayload | null {
  return readStore().months[monthKey(workerId, year, month)] ?? null;
}

function summarize(records: WorkerAttendance[]): AttendanceMonthSummary {
  const summary: AttendanceMonthSummary = {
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
  return summary;
}

function applyUpsertToCaches(
  store: OfflineStore,
  attendance: WorkerAttendance,
): void {
  const board = store.boards[attendance.workDate];
  if (board) {
    store.boards[attendance.workDate] = {
      ...board,
      rows: board.rows.map((row) =>
        row.worker.id === attendance.workerId
          ? { ...row, attendance }
          : row,
      ),
    };
  }

  const prefix = `${attendance.workerId}:`;
  for (const key of Object.keys(store.months)) {
    if (!key.startsWith(prefix)) continue;
    const month = store.months[key];
    if (!month) continue;
    const exists = month.records.some(
      (r) => r.workDate === attendance.workDate || r.id === attendance.id,
    );
    const records = exists
      ? month.records.map((r) =>
          r.workDate === attendance.workDate || r.id === attendance.id
            ? attendance
            : r,
        )
      : [...month.records, attendance];
    store.months[key] = { records, summary: summarize(records) };
  }
}

function applyDeleteToCaches(
  store: OfflineStore,
  workerId: string,
  workDate: string,
  attendanceId: string | null,
): void {
  const board = store.boards[workDate];
  if (board) {
    store.boards[workDate] = {
      ...board,
      rows: board.rows.map((row) =>
        row.worker.id === workerId ? { ...row, attendance: null } : row,
      ),
    };
  }

  const prefix = `${workerId}:`;
  for (const key of Object.keys(store.months)) {
    if (!key.startsWith(prefix)) continue;
    const month = store.months[key];
    if (!month) continue;
    const records = month.records.filter((r) => {
      if (attendanceId && r.id === attendanceId) return false;
      return !(r.workerId === workerId && r.workDate === workDate);
    });
    store.months[key] = { records, summary: summarize(records) };
  }
}

/** Drop older day-level ops for the same worker/date, keep order of others. */
function replaceDayPending(
  pending: PendingOp[],
  workerId: string,
  workDate: string,
  next: PendingUpsert | PendingDelete,
): PendingOp[] {
  const key = dayKey(workerId, workDate);
  const kept = pending.filter((op) => {
    if (op.type === "mark_all_present") return true;
    return dayKey(op.workerId, op.workDate) !== key;
  });
  return [...kept, next];
}

export function buildLocalAttendance(input: {
  localId: string;
  workerId: string;
  workDate: string;
  status: AttendanceStatus;
  projectId?: string | null;
  projectLabel?: string;
  note?: string;
  workerName?: string;
  previous?: WorkerAttendance | null;
}): WorkerAttendance {
  const now = new Date().toISOString();
  return {
    id: input.localId,
    workerId: input.workerId,
    workDate: input.workDate,
    status: input.status,
    projectId: input.projectId ?? undefined,
    projectLabel: input.projectLabel ?? "",
    note: input.note ?? "",
    createdAt: input.previous?.createdAt ?? now,
    updatedAt: now,
    workerName: input.workerName ?? input.previous?.workerName,
  };
}

export function enqueueAttendanceUpsert(input: {
  workerId: string;
  workDate: string;
  status: AttendanceStatus;
  projectId?: string | null;
  projectLabel?: string;
  note?: string;
  previous?: WorkerAttendance | null;
  workerName?: string;
}): WorkerAttendance {
  const store = readStore();
  const localId =
    input.previous && isLocalId(input.previous.id)
      ? input.previous.id
      : input.previous?.id && !isLocalId(input.previous.id)
        ? makeLocalAttendanceId()
        : makeLocalAttendanceId();

  // Prefer keeping existing local id; for server rows we still use a local
  // queue entry but apply optimistic UI with a stable temp id only when needed.
  const optimisticId =
    input.previous && !isLocalId(input.previous.id)
      ? input.previous.id
      : localId;

  const attendance = buildLocalAttendance({
    localId: optimisticId,
    workerId: input.workerId,
    workDate: input.workDate,
    status: input.status,
    projectId: input.projectId,
    projectLabel: input.projectLabel,
    note: input.note,
    workerName: input.workerName,
    previous: input.previous,
  });

  const op: PendingUpsert = {
    type: "upsert",
    workerId: input.workerId,
    workDate: input.workDate,
    status: input.status,
    projectId: input.projectId ?? null,
    projectLabel: input.projectLabel ?? "",
    note: input.note ?? "",
    localId: optimisticId,
    updatedAt: new Date().toISOString(),
  };

  store.pending = replaceDayPending(
    store.pending,
    input.workerId,
    input.workDate,
    op,
  );
  applyUpsertToCaches(store, attendance);
  writeStore(store);
  return attendance;
}

export function enqueueAttendanceDelete(input: {
  workerId: string;
  workDate: string;
  attendanceId: string | null;
}): void {
  const store = readStore();

  // Never-synced local row: drop pending upsert and don't send delete.
  if (isLocalId(input.attendanceId)) {
    store.pending = store.pending.filter((op) => {
      if (op.type === "mark_all_present") return true;
      return dayKey(op.workerId, op.workDate) !== dayKey(input.workerId, input.workDate);
    });
    applyDeleteToCaches(store, input.workerId, input.workDate, input.attendanceId);
    writeStore(store);
    return;
  }

  const op: PendingDelete = {
    type: "delete",
    workerId: input.workerId,
    workDate: input.workDate,
    attendanceId: input.attendanceId,
    updatedAt: new Date().toISOString(),
  };
  store.pending = replaceDayPending(
    store.pending,
    input.workerId,
    input.workDate,
    op,
  );
  applyDeleteToCaches(store, input.workerId, input.workDate, input.attendanceId);
  writeStore(store);
}

export function enqueueMarkAllPresent(input: {
  workDate: string;
  rows: AttendanceDayBoardRow[];
  workerIds?: string[];
}): { updated: number; board: BoardPayload } {
  const store = readStore();
  const targets = input.rows.filter((row) => {
    if (input.workerIds && input.workerIds.length > 0) {
      return input.workerIds.includes(row.worker.id);
    }
    return row.worker.isActive && !row.attendance;
  });

  const now = new Date().toISOString();
  let board: BoardPayload = store.boards[input.workDate] ?? {
    date: input.workDate,
    rows: input.rows,
  };

  for (const row of targets) {
    const attendance = buildLocalAttendance({
      localId: makeLocalAttendanceId(),
      workerId: row.worker.id,
      workDate: input.workDate,
      status: "present",
      workerName: row.worker.fullName,
    });
    const op: PendingUpsert = {
      type: "upsert",
      workerId: row.worker.id,
      workDate: input.workDate,
      status: "present",
      projectId: null,
      projectLabel: "",
      note: "",
      localId: attendance.id,
      updatedAt: now,
    };
    store.pending = replaceDayPending(
      store.pending,
      row.worker.id,
      input.workDate,
      op,
    );
    applyUpsertToCaches(store, attendance);
    board = {
      date: input.workDate,
      rows: (store.boards[input.workDate]?.rows ?? board.rows).map((r) =>
        r.worker.id === row.worker.id ? { ...r, attendance } : r,
      ),
    };
    store.boards[input.workDate] = board;
  }

  writeStore(store);
  return { updated: targets.length, board };
}

export function peekPendingOps(): PendingOp[] {
  return readStore().pending.slice();
}

export function clearPendingOps(): void {
  const store = readStore();
  store.pending = [];
  writeStore(store);
}

export function removePendingOpAt(index: number): void {
  const store = readStore();
  if (index < 0 || index >= store.pending.length) return;
  store.pending = store.pending.filter((_, i) => i !== index);
  writeStore(store);
}

export function setPendingOps(pending: PendingOp[]): void {
  const store = readStore();
  store.pending = pending;
  writeStore(store);
}

/** Merge a freshly loaded board with any still-pending local edits. */
export function overlayPendingOnBoard(board: BoardPayload): BoardPayload {
  const pending = readStore().pending;
  let rows = board.rows.map((r) => ({ ...r }));

  for (const op of pending) {
    if (op.type === "mark_all_present") continue;
    if (op.workDate !== board.date) continue;
    rows = rows.map((row) => {
      if (row.worker.id !== op.workerId) return row;
      if (op.type === "delete") return { ...row, attendance: null };
      return {
        ...row,
        attendance: buildLocalAttendance({
          localId: op.localId,
          workerId: op.workerId,
          workDate: op.workDate,
          status: op.status,
          projectId: op.projectId,
          projectLabel: op.projectLabel,
          note: op.note,
          workerName: row.worker.fullName,
          previous: row.attendance,
        }),
      };
    });
  }

  return { date: board.date, rows };
}

export function overlayPendingOnMonth(
  workerId: string,
  year: number,
  month: number,
  payload: MonthPayload,
): MonthPayload {
  const pending = readStore().pending;
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  let records = payload.records.slice();

  for (const op of pending) {
    if (op.type === "mark_all_present") continue;
    if (op.workerId !== workerId) continue;
    if (!op.workDate.startsWith(prefix)) continue;

    if (op.type === "delete") {
      records = records.filter((r) => r.workDate !== op.workDate);
      continue;
    }

    const next = buildLocalAttendance({
      localId: op.localId,
      workerId: op.workerId,
      workDate: op.workDate,
      status: op.status,
      projectId: op.projectId,
      projectLabel: op.projectLabel,
      note: op.note,
      previous: records.find((r) => r.workDate === op.workDate) ?? null,
    });
    const idx = records.findIndex((r) => r.workDate === op.workDate);
    if (idx >= 0) records[idx] = next;
    else records.push(next);
  }

  return { records, summary: summarize(records) };
}

export function listCachedWorkers(): Worker[] {
  const store = readStore();
  const dates = Object.keys(store.boards).sort();
  const latest = dates.length ? store.boards[dates[dates.length - 1]] : null;
  return latest?.rows.map((r) => r.worker) ?? [];
}
