import type {
  AssignmentStatus,
  AttendanceStatus,
  SalaryPeriodStatus,
  WorkerType,
} from "./types";

export const WORKER_TYPE_LABELS: Record<WorkerType, string> = {
  salaried: "موظف براتب",
  task: "عامل بالمهمة",
};

export const SALARY_STATUS_LABELS: Record<SalaryPeriodStatus, string> = {
  unpaid: "غير مدفوع",
  partial: "مدفوع جزئياً",
  paid: "خالص",
};

export const ADJUSTMENT_KIND_LABELS = {
  bonus: "مكافأة",
  deduction: "خصم",
} as const;

export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  todo: "للإنجاز",
  in_progress: "قيد التنفيذ",
  completed: "منتهٍ",
};

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "حاضر",
  absent: "غائب",
  half_day: "نصف يوم",
  holiday: "عطلة",
};

export const MONTH_LABELS = [
  "",
  "جانفي",
  "فيفري",
  "مارس",
  "أفريل",
  "ماي",
  "جوان",
  "جويلية",
  "أوت",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
] as const;

export function formatSalaryPeriodLabel(month: number, year: number): string {
  return `${MONTH_LABELS[month] ?? month} ${year}`;
}
