import { COMPANY } from "@/lib/constants";
import { formatDA, formatDate } from "@/lib/format";
import { formatSalaryPeriodLabel } from "./labels";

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
  totalAdvances?: number;
  totalPayments?: number;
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

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${kindLabel} — ${data.workerName}</title>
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
      max-width: 420px;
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
    .brand__phone { font-size: 0.8rem; color: #444; margin-top: 4px; direction: ltr; }
    h1 {
      font-size: 1.05rem;
      text-align: center;
      margin: 0 0 14px;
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
    .actions { text-align: center; margin: 16px 0; }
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
    <button onclick="window.print()">طباعة</button>
  </div>
  <article class="receipt">
    <header class="brand">
      <div class="brand__acronym">${COMPANY.acronym}</div>
      <div class="brand__name">${COMPANY.name}</div>
      <div class="brand__phone">${COMPANY.phone}</div>
    </header>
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
    <div class="row total"><span>المبلغ</span><strong>${formatDA(data.amount)}</strong></div>
    <div class="row"><span>المتبقي</span><strong>${formatDA(data.remainingBalance)}</strong></div>
    <div class="sign">
      <div><div class="sign__line">توقيع المسؤول</div></div>
      <div><div class="sign__line">توقيع العامل</div></div>
    </div>
  </article>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 200); };</script>
</body>
</html>`;

  const win = window.open("", "_blank", "noopener,noreferrer,width=480,height=720");
  if (!win) {
    alert("تعذّر فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة");
    return;
  }
  win.document.write(html);
  win.document.close();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
