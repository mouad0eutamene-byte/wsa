import { supabaseServer } from "@/lib/supabase/server";
import {
  WorkersValidationError,
  assertPositiveAmount,
  assertValidDate,
  assertMonthYear,
  assertWithinRemaining,
  buildWorkerListBalance,
  calcTaskWorkerBalance,
  isPeriodSettled,
  nextMonthYear,
  recalcSalaryPeriodTotals,
  validateAssignmentInput,
  validateWorkerInput,
} from "./calculations";
import { formatSalaryPeriodLabel } from "./labels";
import type {
  AssignmentInput,
  AssignmentStatus,
  BulkSalaryPeriodResult,
  MoneyEntryInput,
  MoneyEntryUpdateInput,
  SalaryAdjustment,
  SalaryAdjustmentInput,
  SalaryAdjustmentKind,
  SalaryPeriod,
  SalaryPeriodInput,
  SalaryPeriodStatus,
  Worker,
  WorkerAdvance,
  WorkerInput,
  WorkerListItem,
  WorkerPayment,
  WorkerProjectAssignment,
  WorkersDashboardStats,
  WorkerType,
} from "./types";

type WorkerRow = {
  id: string;
  full_name: string;
  phone: string;
  worker_type: WorkerType;
  position: string | null;
  specialty: string | null;
  monthly_salary: number | string | null;
  is_active: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
};

type SalaryPeriodRow = {
  id: string;
  worker_id: string;
  month: number;
  year: number;
  monthly_salary_snapshot: number | string;
  total_bonuses?: number | string | null;
  total_deductions?: number | string | null;
  net_salary?: number | string | null;
  total_advances: number | string;
  total_payments: number | string;
  remaining_amount: number | string;
  status: SalaryPeriodStatus;
  created_at: string;
  updated_at: string;
};

type AdvanceRow = {
  id: string;
  worker_id: string;
  amount: number | string;
  date: string;
  note: string;
  salary_period_id: string | null;
  created_at: string;
  updated_at?: string | null;
};

type PaymentRow = {
  id: string;
  worker_id: string;
  amount: number | string;
  date: string;
  note: string;
  salary_period_id: string | null;
  created_at: string;
  updated_at?: string | null;
};

type AdjustmentRow = {
  id: string;
  worker_id: string;
  salary_period_id: string;
  kind: SalaryAdjustmentKind;
  amount: number | string;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
};

type AssignmentRow = {
  id: string;
  worker_id: string;
  project_id: string;
  project_label: string;
  agreed_price: number | string;
  status: AssignmentStatus;
  start_date: string | null;
  end_date: string | null;
  notes: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
  workers?: { full_name: string } | { full_name: string }[] | null;
};

function mapWorker(row: WorkerRow): Worker {
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    workerType: row.worker_type,
    position: row.position ?? undefined,
    specialty: row.specialty ?? undefined,
    monthlySalary:
      row.monthly_salary == null ? undefined : Number(row.monthly_salary),
    isActive: row.is_active,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPeriod(row: SalaryPeriodRow): SalaryPeriod {
  const base = Number(row.monthly_salary_snapshot);
  const totalBonuses = Number(row.total_bonuses ?? 0);
  const totalDeductions = Number(row.total_deductions ?? 0);
  const netSalary =
    row.net_salary != null
      ? Number(row.net_salary)
      : base + totalBonuses - totalDeductions;
  return {
    id: row.id,
    workerId: row.worker_id,
    month: row.month,
    year: row.year,
    monthlySalarySnapshot: base,
    totalBonuses,
    totalDeductions,
    netSalary,
    totalAdvances: Number(row.total_advances),
    totalPayments: Number(row.total_payments),
    remainingAmount: Number(row.remaining_amount),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAdvance(row: AdvanceRow): WorkerAdvance {
  return {
    id: row.id,
    workerId: row.worker_id,
    amount: Number(row.amount),
    date: row.date,
    note: row.note,
    salaryPeriodId: row.salary_period_id ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? undefined,
  };
}

function mapPayment(row: PaymentRow): WorkerPayment {
  return {
    id: row.id,
    workerId: row.worker_id,
    amount: Number(row.amount),
    date: row.date,
    note: row.note,
    salaryPeriodId: row.salary_period_id ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? undefined,
  };
}

function mapAdjustment(row: AdjustmentRow): SalaryAdjustment {
  return {
    id: row.id,
    workerId: row.worker_id,
    salaryPeriodId: row.salary_period_id,
    kind: row.kind,
    amount: Number(row.amount),
    date: row.date,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAssignment(row: AssignmentRow): WorkerProjectAssignment {
  const workerRel = Array.isArray(row.workers) ? row.workers[0] : row.workers;
  return {
    id: row.id,
    workerId: row.worker_id,
    projectId: row.project_id,
    projectLabel: row.project_label,
    agreedPrice: Number(row.agreed_price),
    status: row.status,
    startDate: row.start_date ?? undefined,
    endDate: row.end_date ?? undefined,
    notes: row.notes,
    isCurrent: row.is_current,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    workerName: workerRel?.full_name,
  };
}

function roleLabel(worker: Worker): string {
  if (worker.workerType === "salaried") return worker.position?.trim() || "—";
  return worker.specialty?.trim() || "—";
}

function assertWorkerActiveForMoney(worker: Worker): void {
  if (!worker.isActive) {
    throw new WorkersValidationError(
      "العامل معطل — يمكن عرض السجل فقط دون إضافة سلف أو مدفوعات",
    );
  }
}

async function getPeriodOrThrow(periodId: string): Promise<SalaryPeriod> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("salary_periods")
    .select("*")
    .eq("id", periodId)
    .single();
  if (error) throw error;
  return mapPeriod(data as SalaryPeriodRow);
}

async function refreshSalaryPeriod(periodId: string): Promise<SalaryPeriod> {
  const db = supabaseServer();
  const { data: periodRow, error: periodError } = await db
    .from("salary_periods")
    .select("*")
    .eq("id", periodId)
    .single();
  if (periodError) throw periodError;
  const period = mapPeriod(periodRow as SalaryPeriodRow);

  const [
    { data: advances, error: aErr },
    { data: payments, error: pErr },
    { data: adjustments, error: adjErr },
  ] = await Promise.all([
    db.from("worker_advances").select("*").eq("salary_period_id", periodId),
    db.from("worker_payments").select("*").eq("salary_period_id", periodId),
    db.from("salary_adjustments").select("*").eq("salary_period_id", periodId),
  ]);
  if (aErr) throw aErr;
  if (pErr) throw pErr;
  if (adjErr) throw adjErr;

  const adjList = (adjustments as AdjustmentRow[] | null)?.map(mapAdjustment) ?? [];
  const bonuses = adjList.filter((a) => a.kind === "bonus");
  const deductions = adjList.filter((a) => a.kind === "deduction");

  const totals = recalcSalaryPeriodTotals({
    monthlySalarySnapshot: period.monthlySalarySnapshot,
    bonuses,
    deductions,
    advances: (advances as AdvanceRow[]).map(mapAdvance),
    payments: (payments as PaymentRow[]).map(mapPayment),
  });

  const { data: updated, error: uErr } = await db
    .from("salary_periods")
    .update({
      total_bonuses: totals.totalBonuses,
      total_deductions: totals.totalDeductions,
      net_salary: totals.netSalary,
      total_advances: totals.totalAdvances,
      total_payments: totals.totalPayments,
      remaining_amount: totals.remainingAmount,
      status: totals.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", periodId)
    .select("*")
    .single();
  if (uErr) throw uErr;
  return mapPeriod(updated as SalaryPeriodRow);
}

export async function listWorkers(): Promise<Worker[]> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("workers")
    .select("*")
    .order("full_name", { ascending: true });
  if (error) throw error;
  return (data as WorkerRow[]).map(mapWorker);
}

export async function getWorker(id: string): Promise<Worker> {
  const db = supabaseServer();
  const { data, error } = await db.from("workers").select("*").eq("id", id).single();
  if (error) throw error;
  return mapWorker(data as WorkerRow);
}

export async function saveWorker(input: WorkerInput & { id?: string }): Promise<Worker> {
  validateWorkerInput(input);
  const db = supabaseServer();
  const payload = {
    full_name: input.fullName.trim(),
    phone: (input.phone ?? "").trim(),
    worker_type: input.workerType,
    position:
      input.workerType === "salaried" ? (input.position?.trim() || null) : null,
    specialty:
      input.workerType === "task" ? (input.specialty?.trim() || null) : null,
    monthly_salary:
      input.workerType === "salaried" ? assertPositiveAmount(input.monthlySalary!) : null,
    is_active: input.isActive ?? true,
    notes: (input.notes ?? "").trim(),
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    const { data, error } = await db
      .from("workers")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    if (error) throw error;
    return mapWorker(data as WorkerRow);
  }

  const { data, error } = await db.from("workers").insert(payload).select("*").single();
  if (error) throw error;
  return mapWorker(data as WorkerRow);
}

export async function setWorkerActive(id: string, isActive: boolean): Promise<Worker> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("workers")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return mapWorker(data as WorkerRow);
}

/** Hard-delete worker and all related payroll / assignment rows. */
export async function deleteWorker(id: string): Promise<void> {
  const worker = await getWorker(id);
  const db = supabaseServer();

  const steps: Array<{ table: string; error: { message: string } | null }> = [];

  const { error: adjErr } = await db
    .from("salary_adjustments")
    .delete()
    .eq("worker_id", id);
  steps.push({ table: "salary_adjustments", error: adjErr });

  const { error: advErr } = await db
    .from("worker_advances")
    .delete()
    .eq("worker_id", id);
  steps.push({ table: "worker_advances", error: advErr });

  const { error: payErr } = await db
    .from("worker_payments")
    .delete()
    .eq("worker_id", id);
  steps.push({ table: "worker_payments", error: payErr });

  const { error: periodErr } = await db
    .from("salary_periods")
    .delete()
    .eq("worker_id", id);
  steps.push({ table: "salary_periods", error: periodErr });

  const { error: asErr } = await db
    .from("worker_project_assignments")
    .delete()
    .eq("worker_id", id);
  steps.push({ table: "worker_project_assignments", error: asErr });

  for (const step of steps) {
    if (step.error) throw step.error;
  }

  const { error } = await db.from("workers").delete().eq("id", id);
  if (error) {
    if (error.code === "23503") {
      throw new WorkersValidationError(
        `لا يمكن حذف ${worker.fullName} لوجود سجلات مرتبطة. عطّل العامل بدلاً من الحذف.`,
      );
    }
    throw error;
  }
}

export async function listSalaryPeriods(workerId: string): Promise<SalaryPeriod[]> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("salary_periods")
    .select("*")
    .eq("worker_id", workerId)
    .order("year", { ascending: false })
    .order("month", { ascending: false });
  if (error) throw error;
  return (data as SalaryPeriodRow[]).map(mapPeriod);
}

export async function createSalaryPeriod(input: SalaryPeriodInput): Promise<SalaryPeriod> {
  assertMonthYear(input.month, input.year);
  const worker = await getWorker(input.workerId);
  if (worker.workerType !== "salaried") {
    throw new WorkersValidationError("فترات الراتب خاصة بالموظفين فقط");
  }
  if (!worker.isActive) {
    throw new WorkersValidationError(
      "العامل معطل — لا يمكن إنشاء فترة راتب جديدة",
    );
  }

  // Snapshot current salary — never mutate historical periods when profile salary changes.
  const snapshot =
    input.monthlySalarySnapshot ??
    assertPositiveAmount(worker.monthlySalary ?? 0, "الراتب الشهري");
  assertPositiveAmount(snapshot, "الراتب الشهري");

  const existingPeriods = await listSalaryPeriods(input.workerId);
  const unpaidCarry = existingPeriods
    .filter((p) => p.remainingAmount > 0)
    .reduce((s, p) => s + p.remainingAmount, 0);

  const db = supabaseServer();
  const totals = recalcSalaryPeriodTotals({
    monthlySalarySnapshot: snapshot,
    advances: [],
    payments: [],
  });

  const { data, error } = await db
    .from("salary_periods")
    .insert({
      worker_id: input.workerId,
      month: input.month,
      year: input.year,
      monthly_salary_snapshot: snapshot,
      total_bonuses: totals.totalBonuses,
      total_deductions: totals.totalDeductions,
      net_salary: totals.netSalary,
      total_advances: totals.totalAdvances,
      total_payments: totals.totalPayments,
      remaining_amount: totals.remainingAmount,
      status: totals.status,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new WorkersValidationError("فترة راتب موجودة مسبقاً لهذا الشهر");
    }
    throw error;
  }

  const period = mapPeriod(data as SalaryPeriodRow);

  if (input.carryOverUnpaid && unpaidCarry > 0) {
    const carryDate = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
    const newLabel = formatSalaryPeriodLabel(input.month, input.year);
    const unpaidPeriods = existingPeriods.filter((p) => p.remainingAmount > 0);

    // Move obligation forward: bonus on new period, deduction on each prior period
    // so global outstanding is not double-counted.
    await addAdjustment({
      workerId: input.workerId,
      salaryPeriodId: period.id,
      kind: "bonus",
      amount: unpaidCarry,
      date: carryDate,
      note:
        unpaidPeriods.length === 1
          ? `ترحيل المتبقي من ${formatSalaryPeriodLabel(unpaidPeriods[0].month, unpaidPeriods[0].year)}`
          : "ترحيل المتبقي من أشهر سابقة",
    });

    for (const prior of unpaidPeriods) {
      await addAdjustment({
        workerId: input.workerId,
        salaryPeriodId: prior.id,
        kind: "deduction",
        amount: prior.remainingAmount,
        date: carryDate,
        note: `ترحيل المتبقي إلى ${newLabel}`,
      });
    }

    return refreshSalaryPeriod(period.id);
  }

  return period;
}

/** Preview unpaid carry when creating a period (UI alert). */
export async function getUnpaidCarryPreview(workerId: string): Promise<{
  unpaidTotal: number;
  periods: Array<{ id: string; month: number; year: number; remainingAmount: number }>;
}> {
  const periods = await listSalaryPeriods(workerId);
  const unpaid = periods.filter((p) => p.remainingAmount > 0);
  return {
    unpaidTotal: unpaid.reduce((s, p) => s + p.remainingAmount, 0),
    periods: unpaid.map((p) => ({
      id: p.id,
      month: p.month,
      year: p.year,
      remainingAmount: p.remainingAmount,
    })),
  };
}

export async function listAdvances(workerId: string): Promise<WorkerAdvance[]> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("worker_advances")
    .select("*")
    .eq("worker_id", workerId)
    .order("date", { ascending: false });
  if (error) throw error;
  return (data as AdvanceRow[]).map(mapAdvance);
}

export async function listPayments(workerId: string): Promise<WorkerPayment[]> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("worker_payments")
    .select("*")
    .eq("worker_id", workerId)
    .order("date", { ascending: false });
  if (error) throw error;
  return (data as PaymentRow[]).map(mapPayment);
}

export async function listAdjustments(workerId: string): Promise<SalaryAdjustment[]> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("salary_adjustments")
    .select("*")
    .eq("worker_id", workerId)
    .order("date", { ascending: false });
  if (error) throw error;
  return (data as AdjustmentRow[]).map(mapAdjustment);
}

async function insertAdvanceRow(input: {
  workerId: string;
  amount: number;
  date: string;
  note: string;
  salaryPeriodId: string | null;
}): Promise<WorkerAdvance> {
  const db = supabaseServer();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("worker_advances")
    .insert({
      worker_id: input.workerId,
      amount: input.amount,
      date: input.date,
      note: input.note,
      salary_period_id: input.salaryPeriodId,
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapAdvance(data as AdvanceRow);
}

async function ensureNextPeriod(
  workerId: string,
  from: SalaryPeriod,
): Promise<SalaryPeriod> {
  const next = nextMonthYear(from.month, from.year);
  const existing = (await listSalaryPeriods(workerId)).find(
    (p) => p.month === next.month && p.year === next.year,
  );
  if (existing) return existing;
  return createSalaryPeriod({
    workerId,
    month: next.month,
    year: next.year,
  });
}

export async function addAdvance(input: MoneyEntryInput): Promise<WorkerAdvance> {
  assertPositiveAmount(input.amount);
  assertValidDate(input.date);
  const worker = await getWorker(input.workerId);
  assertWorkerActiveForMoney(worker);

  if (worker.workerType !== "salaried") {
    if (input.salaryPeriodId) {
      throw new WorkersValidationError("سلف عامل المهمة لا ترتبط بفترة راتب");
    }
    return insertAdvanceRow({
      workerId: input.workerId,
      amount: input.amount,
      date: input.date,
      note: (input.note ?? "").trim(),
      salaryPeriodId: null,
    });
  }

  if (!input.salaryPeriodId) {
    throw new WorkersValidationError("السلفة يجب ربطها بفترة راتب");
  }
  const period = await getPeriodOrThrow(input.salaryPeriodId);
  if (period.workerId !== worker.id) {
    throw new WorkersValidationError("فترة الراتب لا تخص هذا العامل");
  }
  if (isPeriodSettled(period.remainingAmount)) {
    throw new WorkersValidationError("الشهر خالص — لا يمكن إضافة سلفة");
  }

  const note = (input.note ?? "").trim();

  if (input.amount <= period.remainingAmount) {
    const row = await insertAdvanceRow({
      workerId: input.workerId,
      amount: input.amount,
      date: input.date,
      note,
      salaryPeriodId: period.id,
    });
    await refreshSalaryPeriod(period.id);
    return row;
  }

  if (!input.carryOverExcess) {
    assertWithinRemaining(input.amount, period.remainingAmount);
  }

  const forThis = period.remainingAmount;
  const excess = input.amount - forThis;
  let primary: WorkerAdvance;

  if (forThis > 0) {
    primary = await insertAdvanceRow({
      workerId: input.workerId,
      amount: forThis,
      date: input.date,
      note: note || "سلفة",
      salaryPeriodId: period.id,
    });
    await refreshSalaryPeriod(period.id);
  } else {
    primary = await insertAdvanceRow({
      workerId: input.workerId,
      amount: excess,
      date: input.date,
      note:
        (note || "سلفة") +
        ` (ترحيل فائض من ${formatSalaryPeriodLabel(period.month, period.year)})`,
      salaryPeriodId: (await ensureNextPeriod(input.workerId, period)).id,
    });
    await refreshSalaryPeriod(primary.salaryPeriodId!);
    return primary;
  }

  if (excess > 0) {
    const nextPeriod = await ensureNextPeriod(input.workerId, period);
    await insertAdvanceRow({
      workerId: input.workerId,
      amount: excess,
      date: input.date,
      note:
        (note || "سلفة") +
        ` (ترحيل فائض من ${formatSalaryPeriodLabel(period.month, period.year)})`,
      salaryPeriodId: nextPeriod.id,
    });
    await refreshSalaryPeriod(nextPeriod.id);
  }

  return primary;
}

export async function addPayment(input: MoneyEntryInput): Promise<WorkerPayment> {
  assertPositiveAmount(input.amount);
  assertValidDate(input.date);
  const worker = await getWorker(input.workerId);
  assertWorkerActiveForMoney(worker);

  if (worker.workerType === "salaried") {
    if (!input.salaryPeriodId) {
      throw new WorkersValidationError("الدفعة يجب ربطها بفترة راتب");
    }
    const period = await getPeriodOrThrow(input.salaryPeriodId);
    if (period.workerId !== worker.id) {
      throw new WorkersValidationError("فترة الراتب لا تخص هذا العامل");
    }
    if (isPeriodSettled(period.remainingAmount)) {
      throw new WorkersValidationError("الشهر خالص — لا يمكن إضافة دفعة");
    }
    if (input.amount > period.remainingAmount) {
      if (!input.carryOverExcess) {
        assertWithinRemaining(input.amount, period.remainingAmount);
      } else {
        // Payments: apply up to remaining; excess goes as advance on next month
        const forThis = period.remainingAmount;
        const excess = input.amount - forThis;
        const db = supabaseServer();
        const now = new Date().toISOString();
        const { data, error } = await db
          .from("worker_payments")
          .insert({
            worker_id: input.workerId,
            amount: forThis,
            date: input.date,
            note: (input.note ?? "").trim() || "تسديد راتب الشهر",
            salary_period_id: period.id,
            created_at: now,
            updated_at: now,
          })
          .select("*")
          .single();
        if (error) throw error;
        await refreshSalaryPeriod(period.id);
        if (excess > 0) {
          const nextPeriod = await ensureNextPeriod(input.workerId, period);
          await insertAdvanceRow({
            workerId: input.workerId,
            amount: excess,
            date: input.date,
            note: `فائض دفعة مرحّل من ${formatSalaryPeriodLabel(period.month, period.year)}`,
            salaryPeriodId: nextPeriod.id,
          });
          await refreshSalaryPeriod(nextPeriod.id);
        }
        return mapPayment(data as PaymentRow);
      }
    }

    const db = supabaseServer();
    const now = new Date().toISOString();
    const { data, error } = await db
      .from("worker_payments")
      .insert({
        worker_id: input.workerId,
        amount: input.amount,
        date: input.date,
        note: (input.note ?? "").trim(),
        salary_period_id: period.id,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (error) throw error;
    await refreshSalaryPeriod(period.id);
    return mapPayment(data as PaymentRow);
  }

  if (input.salaryPeriodId) {
    throw new WorkersValidationError("دفعات عامل المهمة لا ترتبط بفترة راتب");
  }

  const db = supabaseServer();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("worker_payments")
    .insert({
      worker_id: input.workerId,
      amount: input.amount,
      date: input.date,
      note: (input.note ?? "").trim(),
      salary_period_id: null,
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapPayment(data as PaymentRow);
}

export async function updateAdvance(
  id: string,
  workerId: string,
  patch: MoneyEntryUpdateInput,
): Promise<WorkerAdvance> {
  const db = supabaseServer();
  const { data: existing, error: eErr } = await db
    .from("worker_advances")
    .select("*")
    .eq("id", id)
    .eq("worker_id", workerId)
    .single();
  if (eErr) throw eErr;
  const current = mapAdvance(existing as AdvanceRow);
  const worker = await getWorker(workerId);
  assertWorkerActiveForMoney(worker);

  const amount = patch.amount != null ? assertPositiveAmount(patch.amount) : current.amount;
  const date = patch.date != null ? assertValidDate(patch.date) : current.date;
  const note = patch.note != null ? patch.note.trim() : current.note;

  if (current.salaryPeriodId) {
    const period = await getPeriodOrThrow(current.salaryPeriodId);
    const available = period.remainingAmount + current.amount;
    assertWithinRemaining(amount, available);
  }

  const { data, error } = await db
    .from("worker_advances")
    .update({
      amount,
      date,
      note,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  if (current.salaryPeriodId) await refreshSalaryPeriod(current.salaryPeriodId);
  return mapAdvance(data as AdvanceRow);
}

export async function deleteAdvance(id: string, workerId: string): Promise<void> {
  const db = supabaseServer();
  const { data: existing, error: eErr } = await db
    .from("worker_advances")
    .select("*")
    .eq("id", id)
    .eq("worker_id", workerId)
    .single();
  if (eErr) throw eErr;
  const current = mapAdvance(existing as AdvanceRow);
  const worker = await getWorker(workerId);
  assertWorkerActiveForMoney(worker);

  const { error } = await db.from("worker_advances").delete().eq("id", id);
  if (error) throw error;
  if (current.salaryPeriodId) await refreshSalaryPeriod(current.salaryPeriodId);
}

export async function updatePayment(
  id: string,
  workerId: string,
  patch: MoneyEntryUpdateInput,
): Promise<WorkerPayment> {
  const db = supabaseServer();
  const { data: existing, error: eErr } = await db
    .from("worker_payments")
    .select("*")
    .eq("id", id)
    .eq("worker_id", workerId)
    .single();
  if (eErr) throw eErr;
  const current = mapPayment(existing as PaymentRow);
  const worker = await getWorker(workerId);
  assertWorkerActiveForMoney(worker);

  const amount = patch.amount != null ? assertPositiveAmount(patch.amount) : current.amount;
  const date = patch.date != null ? assertValidDate(patch.date) : current.date;
  const note = patch.note != null ? patch.note.trim() : current.note;

  if (current.salaryPeriodId) {
    const period = await getPeriodOrThrow(current.salaryPeriodId);
    const available = period.remainingAmount + current.amount;
    assertWithinRemaining(amount, available);
  }

  const { data, error } = await db
    .from("worker_payments")
    .update({
      amount,
      date,
      note,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  if (current.salaryPeriodId) await refreshSalaryPeriod(current.salaryPeriodId);
  return mapPayment(data as PaymentRow);
}

export async function deletePayment(id: string, workerId: string): Promise<void> {
  const db = supabaseServer();
  const { data: existing, error: eErr } = await db
    .from("worker_payments")
    .select("*")
    .eq("id", id)
    .eq("worker_id", workerId)
    .single();
  if (eErr) throw eErr;
  const current = mapPayment(existing as PaymentRow);
  const worker = await getWorker(workerId);
  assertWorkerActiveForMoney(worker);

  const { error } = await db.from("worker_payments").delete().eq("id", id);
  if (error) throw error;
  if (current.salaryPeriodId) await refreshSalaryPeriod(current.salaryPeriodId);
}

export async function addAdjustment(
  input: SalaryAdjustmentInput,
): Promise<SalaryAdjustment> {
  assertPositiveAmount(input.amount);
  assertValidDate(input.date);
  if (input.kind !== "bonus" && input.kind !== "deduction") {
    throw new WorkersValidationError("نوع التعديل غير صالح");
  }
  const worker = await getWorker(input.workerId);
  if (worker.workerType !== "salaried") {
    throw new WorkersValidationError("المكافآت والخصومات خاصة بالموظفين");
  }
  assertWorkerActiveForMoney(worker);

  const period = await getPeriodOrThrow(input.salaryPeriodId);
  if (period.workerId !== worker.id) {
    throw new WorkersValidationError("فترة الراتب لا تخص هذا العامل");
  }

  const db = supabaseServer();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("salary_adjustments")
    .insert({
      worker_id: input.workerId,
      salary_period_id: input.salaryPeriodId,
      kind: input.kind,
      amount: input.amount,
      date: input.date,
      note: (input.note ?? "").trim(),
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();
  if (error) throw error;
  await refreshSalaryPeriod(input.salaryPeriodId);
  return mapAdjustment(data as AdjustmentRow);
}

export async function updateAdjustment(
  id: string,
  workerId: string,
  patch: Partial<{
    kind: SalaryAdjustmentKind;
    amount: number;
    date: string;
    note: string;
  }>,
): Promise<SalaryAdjustment> {
  const db = supabaseServer();
  const { data: existing, error: eErr } = await db
    .from("salary_adjustments")
    .select("*")
    .eq("id", id)
    .eq("worker_id", workerId)
    .single();
  if (eErr) throw eErr;
  const current = mapAdjustment(existing as AdjustmentRow);
  const worker = await getWorker(workerId);
  assertWorkerActiveForMoney(worker);

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.kind != null) {
    if (patch.kind !== "bonus" && patch.kind !== "deduction") {
      throw new WorkersValidationError("نوع التعديل غير صالح");
    }
    payload.kind = patch.kind;
  }
  if (patch.amount != null) payload.amount = assertPositiveAmount(patch.amount);
  if (patch.date != null) payload.date = assertValidDate(patch.date);
  if (patch.note != null) payload.note = patch.note.trim();

  const { data, error } = await db
    .from("salary_adjustments")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  await refreshSalaryPeriod(current.salaryPeriodId);
  return mapAdjustment(data as AdjustmentRow);
}

export async function deleteAdjustment(id: string, workerId: string): Promise<void> {
  const db = supabaseServer();
  const { data: existing, error: eErr } = await db
    .from("salary_adjustments")
    .select("*")
    .eq("id", id)
    .eq("worker_id", workerId)
    .single();
  if (eErr) throw eErr;
  const current = mapAdjustment(existing as AdjustmentRow);
  const worker = await getWorker(workerId);
  assertWorkerActiveForMoney(worker);

  const { error } = await db.from("salary_adjustments").delete().eq("id", id);
  if (error) throw error;
  await refreshSalaryPeriod(current.salaryPeriodId);
}

export async function listAssignmentsForWorker(
  workerId: string,
): Promise<WorkerProjectAssignment[]> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("worker_project_assignments")
    .select("*")
    .eq("worker_id", workerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as AssignmentRow[]).map(mapAssignment);
}

export async function listAssignmentsForProject(
  projectId: string,
): Promise<WorkerProjectAssignment[]> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("worker_project_assignments")
    .select("*, workers(full_name)")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as AssignmentRow[]).map(mapAssignment);
}

export async function getCurrentAssignment(
  projectId: string,
): Promise<WorkerProjectAssignment | null> {
  const db = supabaseServer();
  const { data, error } = await db
    .from("worker_project_assignments")
    .select("*, workers(full_name)")
    .eq("project_id", projectId)
    .eq("is_current", true)
    .maybeSingle();
  if (error) throw error;
  return data ? mapAssignment(data as AssignmentRow) : null;
}

export async function createAssignment(
  input: AssignmentInput,
): Promise<WorkerProjectAssignment> {
  validateAssignmentInput(input);
  const worker = await getWorker(input.workerId);
  if (worker.workerType !== "task") {
    throw new WorkersValidationError("تعيين المشاريع مخصص لعمال المهمة فقط");
  }
  if (!worker.isActive) {
    throw new WorkersValidationError("لا يمكن تعيين عامل غير نشط");
  }

  const existing = await getCurrentAssignment(input.projectId);
  if (existing) {
    throw new WorkersValidationError(
      "المشروع معيّن حالياً لعامل. استخدم الاستبدال للحفاظ على السجل",
    );
  }

  const db = supabaseServer();
  const { data, error } = await db
    .from("worker_project_assignments")
    .insert({
      worker_id: input.workerId,
      project_id: input.projectId,
      project_label: (input.projectLabel ?? "").trim(),
      agreed_price: input.agreedPrice,
      status: input.status ?? "todo",
      start_date: input.startDate || null,
      end_date: input.endDate || null,
      notes: (input.notes ?? "").trim(),
      is_current: true,
    })
    .select("*, workers(full_name)")
    .single();
  if (error) throw error;
  return mapAssignment(data as AssignmentRow);
}

export async function updateAssignment(
  id: string,
  patch: Partial<{
    status: AssignmentStatus;
    startDate: string;
    endDate: string;
    notes: string;
    projectLabel: string;
  }>,
): Promise<WorkerProjectAssignment> {
  if (patch.startDate) assertValidDate(patch.startDate, "تاريخ البداية");
  if (patch.endDate) assertValidDate(patch.endDate, "تاريخ النهاية");
  if (patch.startDate && patch.endDate && patch.endDate < patch.startDate) {
    throw new WorkersValidationError("تاريخ النهاية يجب أن يكون بعد تاريخ البداية");
  }

  const db = supabaseServer();
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.status != null) payload.status = patch.status;
  if (patch.startDate !== undefined) payload.start_date = patch.startDate || null;
  if (patch.endDate !== undefined) payload.end_date = patch.endDate || null;
  if (patch.notes !== undefined) payload.notes = patch.notes.trim();
  if (patch.projectLabel !== undefined) payload.project_label = patch.projectLabel.trim();

  const { data, error } = await db
    .from("worker_project_assignments")
    .update(payload)
    .eq("id", id)
    .select("*, workers(full_name)")
    .single();
  if (error) throw error;
  return mapAssignment(data as AssignmentRow);
}

/** Replace current worker: keep old assignment history, create a new current row. */
export async function replaceAssignment(
  projectId: string,
  input: AssignmentInput,
): Promise<WorkerProjectAssignment> {
  validateAssignmentInput(input);
  const worker = await getWorker(input.workerId);
  if (worker.workerType !== "task") {
    throw new WorkersValidationError("تعيين المشاريع مخصص لعمال المهمة فقط");
  }

  const db = supabaseServer();
  const current = await getCurrentAssignment(projectId);

  if (current) {
    const { error: archiveError } = await db
      .from("worker_project_assignments")
      .update({ is_current: false, updated_at: new Date().toISOString() })
      .eq("id", current.id);
    if (archiveError) throw archiveError;
  }

  const { data, error } = await db
    .from("worker_project_assignments")
    .insert({
      worker_id: input.workerId,
      project_id: projectId,
      project_label: (input.projectLabel ?? current?.projectLabel ?? "").trim(),
      agreed_price: input.agreedPrice,
      status: input.status ?? "todo",
      start_date: input.startDate || null,
      end_date: input.endDate || null,
      notes: (input.notes ?? "").trim(),
      is_current: true,
    })
    .select("*, workers(full_name)")
    .single();
  if (error) throw error;
  return mapAssignment(data as AssignmentRow);
}

export async function getWorkerProfile(id: string) {
  const worker = await getWorker(id);
  const [periods, advances, payments, assignments, adjustments] = await Promise.all([
    listSalaryPeriods(id),
    listAdvances(id),
    listPayments(id),
    listAssignmentsForWorker(id),
    worker.workerType === "salaried" ? listAdjustments(id) : Promise.resolve([]),
  ]);

  const listBalance = buildWorkerListBalance({
    workerType: worker.workerType,
    periods,
    assignments,
    advances,
    payments,
  });

  const taskBalance =
    worker.workerType === "task"
      ? calcTaskWorkerBalance({
          assignments,
          advances: advances.filter((a) => !a.salaryPeriodId),
          payments: payments.filter((p) => !p.salaryPeriodId),
        })
      : null;

  return {
    worker,
    periods,
    advances,
    payments,
    adjustments,
    assignments,
    balance: listBalance,
    taskBalance,
  };
}

export async function listWorkersWithBalances(filters?: {
  workerType?: WorkerType | "all";
  active?: "all" | "active" | "inactive";
}): Promise<WorkerListItem[]> {
  const workers = await listWorkers();
  const db = supabaseServer();

  const [{ data: periods, error: pErr }, { data: advances, error: aErr }, { data: payments, error: payErr }, { data: assignments, error: asErr }] =
    await Promise.all([
      db.from("salary_periods").select("*"),
      db.from("worker_advances").select("*"),
      db.from("worker_payments").select("*"),
      db.from("worker_project_assignments").select("*"),
    ]);
  if (pErr) throw pErr;
  if (aErr) throw aErr;
  if (payErr) throw payErr;
  if (asErr) throw asErr;

  const allPeriods = (periods as SalaryPeriodRow[]).map(mapPeriod);
  const allAdvances = (advances as AdvanceRow[]).map(mapAdvance);
  const allPayments = (payments as PaymentRow[]).map(mapPayment);
  const allAssignments = (assignments as AssignmentRow[]).map(mapAssignment);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  return workers
    .filter((w) => {
      if (filters?.workerType && filters.workerType !== "all" && w.workerType !== filters.workerType) {
        return false;
      }
      if (filters?.active === "active" && !w.isActive) return false;
      if (filters?.active === "inactive" && w.isActive) return false;
      return true;
    })
    .map((w) => {
      const workerPeriods = allPeriods.filter((p) => p.workerId === w.id);
      const balance = buildWorkerListBalance({
        workerType: w.workerType,
        periods: workerPeriods,
        assignments: allAssignments.filter((a) => a.workerId === w.id),
        advances: allAdvances.filter((a) => a.workerId === w.id),
        payments: allPayments.filter((p) => p.workerId === w.id),
      });
      const latest = workerPeriods[0];
      const hasCurrentMonthPeriod = workerPeriods.some(
        (p) => p.month === currentMonth && p.year === currentYear,
      );
      return {
        ...w,
        ...balance,
        roleLabel: roleLabel(w),
        unpaidPeriodsCount: workerPeriods.filter((p) => p.remainingAmount > 0).length,
        latestPeriodLabel: latest
          ? formatSalaryPeriodLabel(latest.month, latest.year)
          : undefined,
        latestPeriodStatus: latest?.status,
        hasCurrentMonthPeriod:
          w.workerType === "salaried" ? hasCurrentMonthPeriod : true,
      } satisfies WorkerListItem;
    });
}

/**
 * Bulk-create salary periods for a month.
 * Only active salaried workers are included (معطل excluded).
 */
export async function bulkCreateSalaryPeriods(input: {
  month: number;
  year: number;
  carryOverUnpaid?: boolean;
}): Promise<BulkSalaryPeriodResult> {
  assertMonthYear(input.month, input.year);
  const workers = await listWorkers();
  const result: BulkSalaryPeriodResult = {
    month: input.month,
    year: input.year,
    created: [],
    skipped: [],
  };

  for (const worker of workers) {
    if (worker.workerType !== "salaried") {
      continue;
    }
    if (!worker.isActive) {
      result.skipped.push({
        workerId: worker.id,
        workerName: worker.fullName,
        reason: "العامل معطل",
      });
      continue;
    }
    try {
      const period = await createSalaryPeriod({
        workerId: worker.id,
        month: input.month,
        year: input.year,
        carryOverUnpaid: input.carryOverUnpaid,
      });
      result.created.push({
        workerId: worker.id,
        workerName: worker.fullName,
        periodId: period.id,
      });
    } catch (error) {
      result.skipped.push({
        workerId: worker.id,
        workerName: worker.fullName,
        reason:
          error instanceof WorkersValidationError
            ? error.message
            : "تعذّر الإنشاء",
      });
    }
  }

  return result;
}

export async function getWorkersDashboard(): Promise<{
  stats: WorkersDashboardStats;
  workers: WorkerListItem[];
}> {
  const workers = await listWorkersWithBalances({ active: "all" });
  const active = workers.filter((w) => w.isActive);
  const unpaidWorkers = workers
    .filter((w) => w.remainingBalance > 0)
    .sort((a, b) => b.remainingBalance - a.remainingBalance);
  const missingCurrentMonthCount = active.filter(
    (w) => w.workerType === "salaried" && !w.hasCurrentMonthPeriod,
  ).length;
  const stats: WorkersDashboardStats = {
    totalActive: active.length,
    salariedCount: active.filter((w) => w.workerType === "salaried").length,
    taskCount: active.filter((w) => w.workerType === "task").length,
    totalOutstanding: unpaidWorkers.reduce((s, w) => s + w.remainingBalance, 0),
    unpaidWorkers,
    missingCurrentMonthCount,
  };
  return { stats, workers };
}

export function apiErrorMessage(error: unknown): string {
  if (error instanceof WorkersValidationError) return error.message;
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export function isValidationError(error: unknown): boolean {
  return error instanceof WorkersValidationError;
}
