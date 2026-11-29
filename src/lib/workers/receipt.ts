import { formatDA, formatDate } from "@/lib/format";
import { getCompany } from "@/lib/platform/company";
import { formatSalaryPeriodLabel } from "./labels";
import type {
  SalaryAdjustment,
  SalaryPeriod,
  TaskWorkerBalance,
  Worker,
  WorkerAdvance,
  WorkerPayment,
  WorkerProjectAssignment,
} from "./types";
import {
  ADJUSTMENT_KIND_LABELS,
  ASSIGNMENT_STATUS_LABELS,
  SALARY_STATUS_LABELS,
  WORKER_TYPE_LABELS,
} from "./labels";

export type ReceiptKind = "period" | "advance" | "payment";

export interface PayrollReceiptData {
  kind: ReceiptKind;
  workerName: string;
  periodMonth?: number;
  periodYear?: number;
  amount: number;
  remainingBalance: number;
  date: string;
  note?: string;
  baseSalary?: number;
  netSalary?: number;
  totalBonuses?: number;
  totalDeductions?: number;
  totalAdvances?: number;
  totalPayments?: number;
  /** Line items so the worker can see why net differs from base (e.g. absences). */
  adjustments?: SalaryAdjustment[];
}

export interface WorkerStatementData {
  worker: Worker;
  periods: SalaryPeriod[];
  advances: WorkerAdvance[];
  payments: WorkerPayment[];
  adjustments: SalaryAdjustment[];
  assignments: WorkerProjectAssignment[];
  balance: {
    totalAdvances: number;
    totalPayments: number;
    remainingBalance: number;
  };
  taskBalance: TaskWorkerBalance | null;
  printedAt: string;
}

function brandHeaderHtml(): string {
  const company = getCompany();
  return `
    <header class="brand">
      <div class="brand__acronym">${escapeHtml(company.acronym)}</div>
      <div class="brand__name">${escapeHtml(company.name)}</div>
      ${company.address ? `<div class="brand__address">${escapeHtml(company.address)}</div>` : ""}
      <div class="brand__phone">${escapeHtml(company.phone)}</div>
    </header>`;
}

function closePrintFrame(): void {
  document.getElementById("asa-print-frame")?.remove();
}

function openPrintWindow(title: string, bodyHtml: string, wide = false): void {
  // Same-origin iframe preview (not window.open). The old popup used
  // windowFeatures "noopener,noreferrer", which makes open() return null by
  // browser spec — so document.write never ran and print stayed blank.
  closePrintFrame();

  const frame = document.createElement("iframe");
  frame.id = "asa-print-frame";
  frame.setAttribute("title", title);
  frame.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99999;background:#fff";
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    alert("تعذّر فتح نافذة الطباعة");
    return;
  }

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", Tahoma, Arial, sans-serif;
      margin: 0;
      padding: 16px;
      color: #111;
      background: #fff;
    }
    .receipt {
      max-width: ${wide ? "720px" : "420px"};
      margin: 0 auto;
      border: 1px dashed #333;
      padding: 18px 16px;
    }
    .brand {
      text-align: center;
      border-bottom: 1px solid #222;
      padding-bottom: 10px;
      margin-bottom: 12px;
    }
    .brand__acronym {
      font-size: 1.4rem;
      font-weight: 800;
      letter-spacing: 0.04em;
    }
    .brand__name { font-size: 0.95rem; margin-top: 2px; }
    .brand__address { font-size: 0.8rem; color: #444; margin-top: 4px; }
    .brand__phone { font-size: 0.8rem; color: #444; margin-top: 4px; direction: ltr; }
    h1 {
      font-size: 1.05rem;
      text-align: center;
      margin: 0 0 14px;
    }
    h2 {
      font-size: 0.95rem;
      margin: 18px 0 8px;
      border-bottom: 1px solid #ddd;
      padding-bottom: 4px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 5px 0;
      border-bottom: 1px dotted #ccc;
      font-size: 0.92rem;
    }
    .row strong { font-variant-numeric: tabular-nums; }
    .total {
      margin-top: 12px;
      padding-top: 8px;
      border-top: 2px solid #111;
      font-size: 1.05rem;
      font-weight: 800;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.82rem;
      margin-top: 6px;
    }
    th, td {
      border: 1px solid #ccc;
      padding: 6px 5px;
      text-align: right;
    }
    th { background: #f3f3f3; font-weight: 700; }
    .sign {
      margin-top: 28px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      text-align: center;
      font-size: 0.85rem;
    }
    .sign__line {
      margin-top: 36px;
      border-top: 1px solid #333;
      padding-top: 6px;
    }
    .actions {
      text-align: center;
      margin: 16px 0;
      display: flex;
      gap: 8px;
      justify-content: center;
      flex-wrap: wrap;
    }
    @media print {
      .actions { display: none !important; }
      body { padding: 0; }
      .receipt { border: none; max-width: none; }
    }
    @media (max-width: 480px) {
      .receipt { max-width: 80mm; padding: 10px 8px; }
    }
  </style>
</head>
<body>
  <div class="actions">
    <button type="button" onclick="window.print()">طباعة</button>
    <button type="button" id="asa-print-close">إغلاق</button>
  </div>
  ${bodyHtml}
  <script>
    function closePrint() {
      try { window.parent.document.getElementById("asa-print-frame")?.remove(); } catch (e) {}
    }
    document.getElementById("asa-print-close")?.addEventListener("click", closePrint);
    window.addEventListener("afterprint", closePrint);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closePrint();
    });
    window.onload = function () {
      setTimeout(function () { window.print(); }, 200);
    };
  </script>
</body>
</html>`;

  doc.open();
  doc.write(html);
  doc.close();
}

export function openPayrollReceipt(data: PayrollReceiptData): void {
  const periodLabel =
    data.periodMonth && data.periodYear
      ? formatSalaryPeriodLabel(data.periodMonth, data.periodYear)
      : "—";

  const kindLabel =
    data.kind === "advance"
      ? "وصل سلفة"
      : data.kind === "payment"
        ? "وصل دفعة"
        : "وصل راتب الشهر";

  const adjustmentRows = (data.adjustments ?? [])
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((a) => {
      const sign = a.kind === "bonus" ? "+" : "−";
      return `<tr>
        <td>${formatDate(a.date)}</td>
        <td>${escapeHtml(ADJUSTMENT_KIND_LABELS[a.kind])}${a.attendanceId ? " (غياب)" : ""}</td>
        <td>${escapeHtml(a.note || "—")}</td>
        <td><strong>${sign}${formatDA(a.amount)}</strong></td>
      </tr>`;
    })
    .join("");

  const body = `
  <article class="receipt">
    ${brandHeaderHtml()}
    <h1>${kindLabel}</h1>
    <div class="row"><span>العامل</span><strong>${escapeHtml(data.workerName)}</strong></div>
    <div class="row"><span>الفترة</span><strong>${periodLabel}</strong></div>
    <div class="row"><span>التاريخ</span><strong>${formatDate(data.date)}</strong></div>
    ${
      data.baseSalary != null
        ? `<div class="row"><span>الراتب الأساسي</span><strong>${formatDA(data.baseSalary)}</strong></div>`
        : ""
    }
    ${
      data.totalBonuses != null && data.totalBonuses > 0
        ? `<div class="row"><span>المكافآت</span><strong>+${formatDA(data.totalBonuses)}</strong></div>`
        : ""
    }
    ${
      data.totalDeductions != null && data.totalDeductions > 0
        ? `<div class="row"><span>الخصومات (غياب وغيره)</span><strong>−${formatDA(data.totalDeductions)}</strong></div>`
        : ""
    }
    ${
      data.netSalary != null
        ? `<div class="row"><span>الصافي</span><strong>${formatDA(data.netSalary)}</strong></div>`
        : ""
    }
    ${
      data.totalAdvances != null
        ? `<div class="row"><span>إجمالي السلف</span><strong>${formatDA(data.totalAdvances)}</strong></div>`
        : ""
    }
    ${
      data.totalPayments != null
        ? `<div class="row"><span>إجمالي المدفوع</span><strong>${formatDA(data.totalPayments)}</strong></div>`
        : ""
    }
    ${
      data.note
        ? `<div class="row"><span>ملاحظة</span><strong>${escapeHtml(data.note)}</strong></div>`
        : ""
    }
    ${
      adjustmentRows
        ? `<h2>تفاصيل الخصومات والمكافآت</h2>
           <table>
             <thead>
               <tr>
                 <th>التاريخ</th>
                 <th>النوع</th>
                 <th>السبب</th>
                 <th>المبلغ</th>
               </tr>
             </thead>
             <tbody>${adjustmentRows}</tbody>
           </table>`
        : ""
    }
    <div class="row total"><span>المبلغ</span><strong>${formatDA(data.amount)}</strong></div>
    <div class="row"><span>المتبقي</span><strong>${formatDA(data.remainingBalance)}</strong></div>
    <div class="sign">
      <div><div class="sign__line">توقيع المسؤول</div></div>
      <div><div class="sign__line">توقيع العامل</div></div>
    </div>
  </article>`;

  openPrintWindow(`${kindLabel} — ${data.workerName}`, body, Boolean(adjustmentRows));
}

export function openWorkerStatement(data: WorkerStatementData): void {
  const {
    worker,
    periods,
    advances,
    payments,
    adjustments,
    assignments,
    balance,
    taskBalance,
  } = data;
  const typeLabel = WORKER_TYPE_LABELS[worker.workerType];

  const periodRows = periods
    .map(
      (p) => `<tr>
        <td>${escapeHtml(formatSalaryPeriodLabel(p.month, p.year))}</td>
        <td>${formatDA(p.monthlySalarySnapshot)}</td>
        <td>${formatDA(p.totalDeductions)}</td>
        <td>${formatDA(p.netSalary)}</td>
        <td>${formatDA(p.totalAdvances)}</td>
        <td>${formatDA(p.totalPayments)}</td>
        <td>${formatDA(p.remainingAmount)}</td>
        <td>${escapeHtml(SALARY_STATUS_LABELS[p.status])}</td>
      </tr>`,
    )
    .join("");

  const advanceRows = advances
    .slice(0, 40)
    .map(
      (a) => `<tr>
        <td>${formatDate(a.date)}</td>
        <td>${formatDA(a.amount)}</td>
        <td>${escapeHtml(a.note || "—")}</td>
      </tr>`,
    )
    .join("");

  const paymentRows = payments
    .slice(0, 40)
    .map(
      (p) => `<tr>
        <td>${formatDate(p.date)}</td>
        <td>${formatDA(p.amount)}</td>
        <td>${escapeHtml(p.note || "—")}</td>
      </tr>`,
    )
    .join("");

  const adjustmentRows = adjustments
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 80)
    .map((a) => {
      const sign = a.kind === "bonus" ? "+" : "−";
      return `<tr>
        <td>${formatDate(a.date)}</td>
        <td>${escapeHtml(ADJUSTMENT_KIND_LABELS[a.kind])}${a.attendanceId ? " (غياب)" : ""}</td>
        <td>${escapeHtml(a.note || "—")}</td>
        <td><strong>${sign}${formatDA(a.amount)}</strong></td>
      </tr>`;
    })
    .join("");

  const assignmentRows = assignments
    .map(
      (a) => `<tr>
        <td>${escapeHtml(a.projectLabel || a.projectId)}</td>
        <td>${formatDA(a.agreedPrice)}</td>
        <td>${escapeHtml(ASSIGNMENT_STATUS_LABELS[a.status])}</td>
        <td>${a.startDate ? formatDate(a.startDate) : "—"}</td>
        <td>${a.endDate ? formatDate(a.endDate) : "—"}</td>
      </tr>`,
    )
    .join("");

  const body = `
  <article class="receipt">
    ${brandHeaderHtml()}
    <h1>كشف تفاصيل العامل</h1>
    <div class="row"><span>الاسم</span><strong>${escapeHtml(worker.fullName)}</strong></div>
    <div class="row"><span>النوع</span><strong>${escapeHtml(typeLabel)}</strong></div>
    <div class="row"><span>الهاتف</span><strong dir="ltr">${escapeHtml(worker.phone || "—")}</strong></div>
    ${
      worker.workerType === "salaried"
        ? `<div class="row"><span>المنصب</span><strong>${escapeHtml(worker.position || "—")}</strong></div>
           <div class="row"><span>الراتب الشهري</span><strong>${formatDA(worker.monthlySalary ?? 0)}</strong></div>`
        : `<div class="row"><span>التخصص</span><strong>${escapeHtml(worker.specialty || "—")}</strong></div>`
    }
    <div class="row"><span>الحالة</span><strong>${worker.isActive ? "نشط" : "معطل"}</strong></div>
    ${
      worker.notes
        ? `<div class="row"><span>ملاحظات</span><strong>${escapeHtml(worker.notes)}</strong></div>`
        : ""
    }
    <div class="row"><span>تاريخ الطباعة</span><strong>${formatDate(data.printedAt)}</strong></div>

    <div class="row total"><span>إجمالي السلف</span><strong>${formatDA(balance.totalAdvances)}</strong></div>
    <div class="row"><span>إجمالي المدفوع</span><strong>${formatDA(balance.totalPayments)}</strong></div>
    <div class="row"><span>المتبقي الإجمالي</span><strong>${formatDA(balance.remainingBalance)}</strong></div>
    ${
      taskBalance
        ? `<div class="row"><span>مشاريع مكتملة</span><strong>${taskBalance.completedProjectsCount}</strong></div>
           <div class="row"><span>قيمة المشاريع المكتملة</span><strong>${formatDA(taskBalance.completedProjectsTotal)}</strong></div>`
        : ""
    }

    ${
      worker.workerType === "salaried" && periods.length
        ? `<h2>فترات الراتب</h2>
           <table>
             <thead>
               <tr>
                 <th>الفترة</th>
                 <th>الأساسي</th>
                 <th>خصومات</th>
                 <th>الصافي</th>
                 <th>سلف</th>
                 <th>مدفوع</th>
                 <th>متبقي</th>
                 <th>الحالة</th>
               </tr>
             </thead>
             <tbody>${periodRows}</tbody>
           </table>`
        : ""
    }

    ${
      adjustments.length
        ? `<h2>تفاصيل الخصومات والمكافآت (${adjustments.length})</h2>
           <table>
             <thead>
               <tr>
                 <th>التاريخ</th>
                 <th>النوع</th>
                 <th>السبب</th>
                 <th>المبلغ</th>
               </tr>
             </thead>
             <tbody>${adjustmentRows}</tbody>
           </table>`
        : ""
    }

    ${
      advances.length
        ? `<h2>السلف (${advances.length})</h2>
           <table>
             <thead><tr><th>التاريخ</th><th>المبلغ</th><th>ملاحظة</th></tr></thead>
             <tbody>${advanceRows}</tbody>
           </table>`
        : ""
    }

    ${
      payments.length
        ? `<h2>المدفوعات (${payments.length})</h2>
           <table>
             <thead><tr><th>التاريخ</th><th>المبلغ</th><th>ملاحظة</th></tr></thead>
             <tbody>${paymentRows}</tbody>
           </table>`
        : ""
    }

    ${
      assignments.length
        ? `<h2>التعيينات / المشاريع (${assignments.length})</h2>
           <table>
             <thead>
               <tr>
                 <th>المشروع</th>
                 <th>السعر</th>
                 <th>الحالة</th>
                 <th>البداية</th>
                 <th>النهاية</th>
               </tr>
             </thead>
             <tbody>${assignmentRows}</tbody>
           </table>`
        : ""
    }

    <div class="sign">
      <div><div class="sign__line">توقيع المسؤول</div></div>
      <div><div class="sign__line">توقيع العامل</div></div>
    </div>
  </article>`;

  openPrintWindow(`كشف العامل — ${worker.fullName}`, body, true);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
