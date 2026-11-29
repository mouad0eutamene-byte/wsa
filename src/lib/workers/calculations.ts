import type {
  AssignmentStatus,
  AttendanceStatus,
  SalaryPeriodStatus,
  WorkerProjectAssignment,
} from "./types";

export class WorkersValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkersValidationError";
  }
}

/**
 * Standard working days used to derive a daily rate from monthly salary
 * (common Algerian payroll convention: راتب ÷ 26).
 */
export const WORKING_DAYS_PER_MONTH = 26;

/** Fraction of a work day deducted for each attendance status. */
export function absenceDayFraction(status: AttendanceStatus): number {
  if (status === "absent") return 1;
  if (status === "half_day") return 0.5;
  return 0;
}

/** Daily rate from monthly salary snapshot (rounded to 2 decimals). */
export function calcDailyRate(
  monthlySalary: number,
  workingDays = WORKING_DAYS_PER_MONTH,
): number {
  if (!Number.isFinite(monthlySalary) || monthlySalary <= 0) {
    throw new WorkersValidationError("الراتب الشهري غير صالح لحساب يوم العمل");
  }
  if (!Number.isFinite(workingDays) || workingDays <= 0) {
    throw new WorkersValidationError("عدد أيام العمل غير صالح");
  }
  return Math.round((monthlySalary / workingDays) * 100) / 100;
}

/** Deduction amount for an attendance status (0 if no pay impact). */
export function calcAbsenceDeductionAmount(
  monthlySalary: number,
  status: AttendanceStatus,
  workingDays = WORKING_DAYS_PER_MONTH,
): number {
  const fraction = absenceDayFraction(status);
  if (fraction <= 0) return 0;
  const daily = calcDailyRate(monthlySalary, workingDays);
  return Math.round(daily * fraction * 100) / 100;
}

/** Clear Arabic note so the worker understands the payroll line. */
export function buildAbsenceDeductionNote(
  workDate: string,
  status: AttendanceStatus,
): string {
  const [y, m, d] = workDate.split("-");
  const formatted =
    y && m && d ? `${d}/${m}/${y}` : workDate;
  if (status === "half_day") {
    return `خصم نصف يوم عمل بسبب الغياب · ${formatted}`;
  }
  return `خصم يوم عمل بسبب الغياب · ${formatted}`;
}

export function assertPositiveAmount(amount: number, label = "المبلغ"): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new WorkersValidationError(`${label} يجب أن يكون أكبر من صفر`);
  }
  return amount;
}

export function assertValidDate(date: string, label = "التاريخ"): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new WorkersValidationError(`${label} غير صالح`);
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new WorkersValidationError(`${label} غير صالح`);
  }
  return date;
}

export function assertMonthYear(month: number, year: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new WorkersValidationError("الشهر غير صالح");
  }
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new WorkersValidationError("السنة غير صالحة");
  }
}

/** net_salary = base_salary + total_bonuses - total_deductions */
export function calcNetSalary(
  baseSalary: number,
  totalBonuses: number,
  totalDeductions: number,
): number {
  return baseSalary + totalBonuses - totalDeductions;
}

/** remaining = net_salary - (total_advances + total_payments) */
export function calcSalaryRemaining(
  netSalary: number,
  totalAdvances: number,
  totalPayments: number,
): number {
  return netSalary - totalAdvances - totalPayments;
}

export function calcSalaryPeriodStatus(
  netSalary: number,
  totalAdvances: number,
  totalPayments: number,
): { remainingAmount: number; status: SalaryPeriodStatus } {
  const remainingAmount = calcSalaryRemaining(
    netSalary,
    totalAdvances,
    totalPayments,
  );
  const paidOut = totalAdvances + totalPayments;

  // خالص: المتبقي = 0 (أو سالب تاريخياً)
  if (remainingAmount <= 0) {
    return { remainingAmount, status: "paid" };
  }
  // غير مدفوع: لا سلف ولا مدفوعات
  if (paidOut === 0) {
    return { remainingAmount, status: "unpaid" };
  }
  // مدفوع جزئياً
  if (paidOut > 0 && paidOut < netSalary) {
    return { remainingAmount, status: "partial" };
  }
  return { remainingAmount, status: "partial" };
}

export function sumAmounts(entries: Array<{ amount: number }>): number {
  return entries.reduce((sum, entry) => sum + entry.amount, 0);
}

export function recalcSalaryPeriodTotals(input: {
  monthlySalarySnapshot: number;
  bonuses?: Array<{ amount: number }>;
  deductions?: Array<{ amount: number }>;
  advances: Array<{ amount: number }>;
  payments: Array<{ amount: number }>;
}): {
  totalBonuses: number;
  totalDeductions: number;
  netSalary: number;
  totalAdvances: number;
  totalPayments: number;
  remainingAmount: number;
  status: SalaryPeriodStatus;
} {
  const totalBonuses = sumAmounts(input.bonuses ?? []);
  const totalDeductions = sumAmounts(input.deductions ?? []);
  const netSalary = calcNetSalary(
    input.monthlySalarySnapshot,
    totalBonuses,
    totalDeductions,
  );
  const totalAdvances = sumAmounts(input.advances);
  const totalPayments = sumAmounts(input.payments);
  const { remainingAmount, status } = calcSalaryPeriodStatus(
    netSalary,
    totalAdvances,
    totalPayments,
  );
  return {
    totalBonuses,
    totalDeductions,
    netSalary,
    totalAdvances,
    totalPayments,
    remainingAmount,
    status,
  };
}

export function isPeriodSettled(remainingAmount: number): boolean {
  return remainingAmount <= 0;
}

/** Reject amount that exceeds remaining (unless caller handles carry-over). */
export function assertWithinRemaining(
  amount: number,
  remainingBalance: number,
  allowEqual = true,
): void {
  const max = Math.max(0, remainingBalance);
  if (amount > max + (allowEqual ? 1e-9 : 0)) {
    throw new WorkersValidationError("المبلغ يتجاوز المتبقي لهذا الشهر");
  }
}

export function nextMonthYear(
  month: number,
  year: number,
): { month: number; year: number } {
  if (month >= 12) return { month: 1, year: year + 1 };
  return { month: month + 1, year };
}

/** Default transaction date for a selected period. */
export function defaultDateForPeriod(month: number, year: number): string {
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayDay = String(now.getDate()).padStart(2, "0");
  const mm = String(todayMonth).padStart(2, "0");
  const today = `${todayYear}-${mm}-${todayDay}`;

  if (todayYear === year && todayMonth === month) {
    return today;
  }

  // Last day of the selected period month
  const last = new Date(year, month, 0);
  const y = last.getFullYear();
  const m = String(last.getMonth() + 1).padStart(2, "0");
  const d = String(last.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isCompletedAssignment(
  assignment: Pick<WorkerProjectAssignment, "status">,
): boolean {
  return assignment.status === "completed";
}

/** Only completed kitchen projects count toward earned amounts. */
export function calcCompletedProjectsTotal(
  assignments: Array<{ status: AssignmentStatus; agreedPrice: number }>,
): { completedProjectsCount: number; completedProjectsTotal: number } {
  const completed = assignments.filter((a) => a.status === "completed");
  return {
    completedProjectsCount: completed.length,
    completedProjectsTotal: completed.reduce((sum, a) => sum + a.agreedPrice, 0),
  };
}

/**
 * balance = completedProjectsTotal - totalAdvances - totalPayments
 */
export function calcTaskWorkerBalance(input: {
  assignments: Array<{ status: AssignmentStatus; agreedPrice: number }>;
  advances: Array<{ amount: number }>;
  payments: Array<{ amount: number }>;
}): {
  completedProjectsCount: number;
  completedProjectsTotal: number;
  totalAdvances: number;
  totalPayments: number;
  remainingBalance: number;
} {
  const { completedProjectsCount, completedProjectsTotal } =
    calcCompletedProjectsTotal(input.assignments);
  const totalAdvances = sumAmounts(input.advances);
  const totalPayments = sumAmounts(input.payments);
  return {
    completedProjectsCount,
    completedProjectsTotal,
    totalAdvances,
    totalPayments,
    remainingBalance: completedProjectsTotal - totalAdvances - totalPayments,
  };
}

/** Outstanding for a salaried worker = sum of remaining across periods. */
export function calcSalariedOutstanding(
  periods: Array<{ remainingAmount: number }>,
): number {
  return periods.reduce((sum, p) => sum + Math.max(0, p.remainingAmount), 0);
}

export function buildWorkerListBalance(input: {
  workerType: "salaried" | "task";
  periods: Array<{ remainingAmount: number; totalAdvances: number; totalPayments: number }>;
  assignments: Array<{ status: AssignmentStatus; agreedPrice: number }>;
  advances: Array<{ amount: number; salaryPeriodId?: string }>;
  payments: Array<{ amount: number; salaryPeriodId?: string }>;
}): {
  totalAdvances: number;
  totalPayments: number;
  remainingBalance: number;
} {
  if (input.workerType === "salaried") {
    const totalAdvances = input.periods.reduce((s, p) => s + p.totalAdvances, 0);
    const totalPayments = input.periods.reduce((s, p) => s + p.totalPayments, 0);
    return {
      totalAdvances,
      totalPayments,
      remainingBalance: calcSalariedOutstanding(input.periods),
    };
  }

  // Task advances/payments are worker-level (no salary period).
  const taskAdvances = input.advances.filter((a) => !a.salaryPeriodId);
  const taskPayments = input.payments.filter((p) => !p.salaryPeriodId);
  const balance = calcTaskWorkerBalance({
    assignments: input.assignments,
    advances: taskAdvances,
    payments: taskPayments,
  });
  return {
    totalAdvances: balance.totalAdvances,
    totalPayments: balance.totalPayments,
    remainingBalance: balance.remainingBalance,
  };
}

export function validateWorkerInput(input: {
  fullName: string;
  workerType: "salaried" | "task";
  monthlySalary?: number;
}): void {
  if (!input.fullName.trim()) {
    throw new WorkersValidationError("اسم العامل مطلوب");
  }
  if (input.workerType === "salaried") {
    assertPositiveAmount(input.monthlySalary ?? 0, "الراتب الشهري");
  } else if (input.monthlySalary != null) {
    throw new WorkersValidationError("عامل المهمة لا يملك راتباً شهرياً");
  }
}

export function validateAssignmentInput(input: {
  agreedPrice: number;
  startDate?: string;
  endDate?: string;
}): void {
  assertPositiveAmount(input.agreedPrice, "السعر المتفق عليه");
  if (input.startDate) assertValidDate(input.startDate, "تاريخ البداية");
  if (input.endDate) assertValidDate(input.endDate, "تاريخ النهاية");
  if (input.startDate && input.endDate && input.endDate < input.startDate) {
    throw new WorkersValidationError("تاريخ النهاية يجب أن يكون بعد تاريخ البداية");
  }
}
