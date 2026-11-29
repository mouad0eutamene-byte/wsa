import test from "node:test";
import assert from "node:assert/strict";
import {
  WorkersValidationError,
  WORKING_DAYS_PER_MONTH,
  assertPositiveAmount,
  assertWithinRemaining,
  absenceDayFraction,
  buildAbsenceDeductionNote,
  buildWorkerListBalance,
  calcAbsenceDeductionAmount,
  calcCompletedProjectsTotal,
  calcDailyRate,
  calcNetSalary,
  calcSalaryPeriodStatus,
  calcSalaryRemaining,
  calcTaskWorkerBalance,
  defaultDateForPeriod,
  isPeriodSettled,
  nextMonthYear,
  recalcSalaryPeriodTotals,
  validateAssignmentInput,
  validateWorkerInput,
} from "./calculations";

test("monthly salary remaining calculation", () => {
  assert.equal(calcSalaryRemaining(50000, 10000, 15000), 25000);
});

test("net salary with bonuses and deductions", () => {
  assert.equal(calcNetSalary(50000, 5000, 2000), 53000);
  const result = recalcSalaryPeriodTotals({
    monthlySalarySnapshot: 50000,
    bonuses: [{ amount: 5000 }],
    deductions: [{ amount: 2000 }],
    advances: [{ amount: 10000 }],
    payments: [{ amount: 13000 }],
  });
  assert.equal(result.netSalary, 53000);
  assert.equal(result.remainingAmount, 30000);
  assert.equal(result.status, "partial");
});

test("multiple advances in one month", () => {
  const result = recalcSalaryPeriodTotals({
    monthlySalarySnapshot: 60000,
    advances: [{ amount: 5000 }, { amount: 7000 }, { amount: 3000 }],
    payments: [],
  });
  assert.equal(result.totalAdvances, 15000);
  assert.equal(result.totalPayments, 0);
  assert.equal(result.remainingAmount, 45000);
  assert.equal(result.status, "partial");
});

test("partial salary payments", () => {
  const result = calcSalaryPeriodStatus(40000, 0, 15000);
  assert.equal(result.remainingAmount, 25000);
  assert.equal(result.status, "partial");
});

test("fully paid salary month (خالص)", () => {
  const result = recalcSalaryPeriodTotals({
    monthlySalarySnapshot: 40000,
    advances: [{ amount: 10000 }],
    payments: [{ amount: 20000 }, { amount: 10000 }],
  });
  assert.equal(result.remainingAmount, 0);
  assert.equal(result.status, "paid");
  assert.equal(isPeriodSettled(result.remainingAmount), true);
});

test("overpayment rejected", () => {
  assert.throws(
    () => assertWithinRemaining(5001, 5000),
    (err: unknown) =>
      err instanceof WorkersValidationError &&
      err.message.includes("يتجاوز المتبقي"),
  );
});

test("next month wrap and default date", () => {
  assert.deepEqual(nextMonthYear(12, 2026), { month: 1, year: 2027 });
  assert.deepEqual(nextMonthYear(11, 2026), { month: 12, year: 2026 });
  const past = defaultDateForPeriod(1, 2020);
  assert.equal(past, "2020-01-31");
});

test("completed kitchen project calculation", () => {
  const result = calcCompletedProjectsTotal([
    { status: "completed", agreedPrice: 80000 },
    { status: "in_progress", agreedPrice: 50000 },
    { status: "todo", agreedPrice: 40000 },
  ]);
  assert.equal(result.completedProjectsCount, 1);
  assert.equal(result.completedProjectsTotal, 80000);
});

test("in-progress projects excluded from earned balance", () => {
  const balance = calcTaskWorkerBalance({
    assignments: [
      { status: "in_progress", agreedPrice: 90000 },
      { status: "completed", agreedPrice: 60000 },
    ],
    advances: [],
    payments: [],
  });
  assert.equal(balance.completedProjectsTotal, 60000);
  assert.equal(balance.remainingBalance, 60000);
});

test("pending projects excluded from earned balance", () => {
  const balance = calcTaskWorkerBalance({
    assignments: [
      { status: "todo", agreedPrice: 70000 },
      { status: "completed", agreedPrice: 45000 },
    ],
    advances: [],
    payments: [],
  });
  assert.equal(balance.completedProjectsCount, 1);
  assert.equal(balance.completedProjectsTotal, 45000);
});

test("multiple completed kitchen projects for one worker", () => {
  const balance = calcTaskWorkerBalance({
    assignments: [
      { status: "completed", agreedPrice: 50000 },
      { status: "completed", agreedPrice: 75000 },
      { status: "completed", agreedPrice: 25000 },
    ],
    advances: [],
    payments: [],
  });
  assert.equal(balance.completedProjectsCount, 3);
  assert.equal(balance.completedProjectsTotal, 150000);
  assert.equal(balance.remainingBalance, 150000);
});

test("task worker advances and payments", () => {
  const balance = calcTaskWorkerBalance({
    assignments: [
      { status: "completed", agreedPrice: 100000 },
      { status: "in_progress", agreedPrice: 80000 },
    ],
    advances: [{ amount: 20000 }, { amount: 10000 }],
    payments: [{ amount: 40000 }],
  });
  assert.equal(balance.completedProjectsTotal, 100000);
  assert.equal(balance.totalAdvances, 30000);
  assert.equal(balance.totalPayments, 40000);
  assert.equal(balance.remainingBalance, 30000);
});

test("worker reassignment history preserves completed earnings", () => {
  // Historical assignment kept even after reassignment; only completed counts.
  const balance = calcTaskWorkerBalance({
    assignments: [
      { status: "completed", agreedPrice: 55000 },
      { status: "in_progress", agreedPrice: 60000 },
    ],
    advances: [{ amount: 5000 }],
    payments: [{ amount: 10000 }],
  });
  assert.equal(balance.completedProjectsTotal, 55000);
  assert.equal(balance.remainingBalance, 40000);
});

test("invalid amounts rejected", () => {
  assert.throws(() => assertPositiveAmount(0), WorkersValidationError);
  assert.throws(() => assertPositiveAmount(-10), WorkersValidationError);
  assert.throws(
    () => validateWorkerInput({ fullName: "أحمد", workerType: "salaried", monthlySalary: 0 }),
    WorkersValidationError,
  );
  assert.throws(
    () => validateAssignmentInput({ agreedPrice: -1 }),
    WorkersValidationError,
  );
});

test("duplicate salary period key concept — same worker/month/year totals", () => {
  // Domain uniqueness is enforced in DB; calculation still aggregates period once.
  const list = buildWorkerListBalance({
    workerType: "salaried",
    periods: [
      { remainingAmount: 12000, totalAdvances: 3000, totalPayments: 5000 },
      { remainingAmount: 0, totalAdvances: 10000, totalPayments: 30000 },
    ],
    assignments: [],
    advances: [],
    payments: [],
  });
  assert.equal(list.totalAdvances, 13000);
  assert.equal(list.totalPayments, 35000);
  assert.equal(list.remainingBalance, 12000);
});

test("unpaid salary month status", () => {
  const result = calcSalaryPeriodStatus(45000, 0, 0);
  assert.equal(result.status, "unpaid");
  assert.equal(result.remainingAmount, 45000);
});

test("absence day fraction and daily rate", () => {
  assert.equal(absenceDayFraction("absent"), 1);
  assert.equal(absenceDayFraction("half_day"), 0.5);
  assert.equal(absenceDayFraction("present"), 0);
  assert.equal(absenceDayFraction("holiday"), 0);
  assert.equal(WORKING_DAYS_PER_MONTH, 26);
  assert.equal(calcDailyRate(52000), 2000);
  assert.equal(calcAbsenceDeductionAmount(52000, "absent"), 2000);
  assert.equal(calcAbsenceDeductionAmount(52000, "half_day"), 1000);
  assert.equal(calcAbsenceDeductionAmount(52000, "present"), 0);
});

test("absence deduction note is clear for the worker", () => {
  assert.equal(
    buildAbsenceDeductionNote("2026-03-05", "absent"),
    "خصم يوم عمل بسبب الغياب · 05/03/2026",
  );
  assert.equal(
    buildAbsenceDeductionNote("2026-03-05", "half_day"),
    "خصم نصف يوم عمل بسبب الغياب · 05/03/2026",
  );
});

test("net salary drops by one day when absence deduction applied", () => {
  const daily = calcDailyRate(52000);
  const result = recalcSalaryPeriodTotals({
    monthlySalarySnapshot: 52000,
    deductions: [{ amount: daily }],
    advances: [],
    payments: [],
  });
  assert.equal(result.totalDeductions, 2000);
  assert.equal(result.netSalary, 50000);
  assert.equal(result.remainingAmount, 50000);
});
