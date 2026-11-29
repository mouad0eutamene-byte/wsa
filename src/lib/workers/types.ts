export type WorkerType = "salaried" | "task";
export type SalaryPeriodStatus = "unpaid" | "partial" | "paid";
export type AssignmentStatus = "todo" | "in_progress" | "completed";
export type SalaryAdjustmentKind = "bonus" | "deduction";
export type AttendanceStatus = "present" | "absent" | "half_day" | "holiday";

export interface Worker {
  id: string;
  fullName: string;
  phone: string;
  workerType: WorkerType;
  position?: string;
  specialty?: string;
  monthlySalary?: number;
  isActive: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SalaryPeriod {
  id: string;
  workerId: string;
  month: number;
  year: number;
  /** Snapshot of current salary at period creation (base_salary). */
  monthlySalarySnapshot: number;
  totalBonuses: number;
  totalDeductions: number;
  netSalary: number;
  totalAdvances: number;
  totalPayments: number;
  remainingAmount: number;
  status: SalaryPeriodStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerAdvance {
  id: string;
  workerId: string;
  amount: number;
  date: string;
  note: string;
  salaryPeriodId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface WorkerPayment {
  id: string;
  workerId: string;
  amount: number;
  date: string;
  note: string;
  salaryPeriodId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SalaryAdjustment {
  id: string;
  workerId: string;
  salaryPeriodId: string;
  kind: SalaryAdjustmentKind;
  amount: number;
  date: string;
  note: string;
  /** When set, this line was auto-created from pointage (absence / half-day). */
  attendanceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerProjectAssignment {
  id: string;
  workerId: string;
  projectId: string;
  projectLabel: string;
  agreedPrice: number;
  status: AssignmentStatus;
  startDate?: string;
  endDate?: string;
  notes: string;
  isCurrent: boolean;
  createdAt: string;
  updatedAt: string;
  workerName?: string;
}

export interface WorkerAttendance {
  id: string;
  workerId: string;
  workDate: string;
  status: AttendanceStatus;
  projectId?: string;
  projectLabel: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  workerName?: string;
}

export interface AttendanceDayBoardRow {
  worker: Worker;
  attendance: WorkerAttendance | null;
}

export interface AttendanceMonthSummary {
  present: number;
  absent: number;
  halfDay: number;
  holiday: number;
  total: number;
}

export interface WorkerListItem extends Worker {
  totalAdvances: number;
  totalPayments: number;
  remainingBalance: number;
  roleLabel: string;
  /** Salaried: count of periods with remaining > 0 */
  unpaidPeriodsCount: number;
  /** Salaried: latest period label e.g. "نوفمبر 2026" */
  latestPeriodLabel?: string;
  /** Salaried: latest period payroll status */
  latestPeriodStatus?: SalaryPeriodStatus;
  /** Whether current calendar month period already exists */
  hasCurrentMonthPeriod: boolean;
}

export interface WorkersDashboardStats {
  totalActive: number;
  salariedCount: number;
  taskCount: number;
  totalOutstanding: number;
  unpaidWorkers: WorkerListItem[];
  /** Active salaried workers missing the selected/current month period */
  missingCurrentMonthCount: number;
}

export interface BulkSalaryPeriodResult {
  month: number;
  year: number;
  created: Array<{ workerId: string; workerName: string; periodId: string }>;
  skipped: Array<{ workerId: string; workerName: string; reason: string }>;
}

export interface SalariedWorkerBalance {
  totalAdvances: number;
  totalPayments: number;
  remainingBalance: number;
  periods: SalaryPeriod[];
}

export interface TaskWorkerBalance {
  completedProjectsCount: number;
  completedProjectsTotal: number;
  totalAdvances: number;
  totalPayments: number;
  remainingBalance: number;
}

export interface WorkerInput {
  fullName: string;
  phone?: string;
  workerType: WorkerType;
  position?: string;
  specialty?: string;
  monthlySalary?: number;
  isActive?: boolean;
  notes?: string;
}

export interface SalaryPeriodInput {
  workerId: string;
  month: number;
  year: number;
  monthlySalarySnapshot?: number;
  /** Carry unpaid remaining from previous periods into this month as a bonus. */
  carryOverUnpaid?: boolean;
}

export interface MoneyEntryInput {
  workerId: string;
  amount: number;
  date: string;
  note?: string;
  salaryPeriodId?: string;
  /** If amount exceeds remaining, split excess into the next month. */
  carryOverExcess?: boolean;
}

export interface MoneyEntryUpdateInput {
  amount?: number;
  date?: string;
  note?: string;
}

export interface SalaryAdjustmentInput {
  workerId: string;
  salaryPeriodId: string;
  kind: SalaryAdjustmentKind;
  amount: number;
  date: string;
  note?: string;
}

export interface AssignmentInput {
  workerId: string;
  projectId: string;
  projectLabel?: string;
  agreedPrice: number;
  status?: AssignmentStatus;
  startDate?: string;
  endDate?: string;
  notes?: string;
}

export interface AttendanceInput {
  workerId: string;
  workDate: string;
  status: AttendanceStatus;
  projectId?: string | null;
  projectLabel?: string;
  note?: string;
}

export interface AttendanceUpdateInput {
  status?: AttendanceStatus;
  projectId?: string | null;
  projectLabel?: string;
  note?: string;
}
