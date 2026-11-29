"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useApp } from "@/context/AppContext";
import { MODEL_LABELS, STAGE_LABELS } from "@/lib/constants";
import { useCompany } from "@/context/CompanyContext";
import { formatDA, formatDate, todayISO } from "@/lib/format";
import { paidAmount, remainingAmount } from "@/lib/types";
import { BrandLogo } from "./BrandLogo";

export function InvoiceView({ id }: { id: string }) {
  const { orders, ready } = useApp();
  const { company } = useCompany();
  const order = useMemo(() => orders.find((o) => o.id === id), [orders, id]);

  if (!ready) return <p className="muted">جاري التحميل…</p>;
  if (!order) {
    return (
      <div className="page">
        <p>الفاتورة غير موجودة.</p>
        <Link href="/factures" className="link">
          العودة
        </Link>
      </div>
    );
  }

  const paid = paidAmount(order);
  const reste = remainingAmount(order);

  return (
    <div className="page invoice-page">
      <header className="page__header no-print">
        <div>
          <p className="eyebrow">
            <Link href="/factures" className="link">
              الفواتير
            </Link>{" "}
            / {order.invoiceNumber}
          </p>
          <h1 className="page__title">فاتورة</h1>
        </div>
        <div className="page__actions">
          {order.linkedQuoteIds?.[0] && (
            <Link href={`/devis/${order.linkedQuoteIds[0]}/print`} className="btn btn--ghost">
              الديفي
            </Link>
          )}
          <Link href={`/clients/${order.id}`} className="btn btn--ghost">
            بطاقة الزبون
          </Link>
          <button type="button" className="btn btn--primary" onClick={() => window.print()}>
            طباعة / PDF
          </button>
        </div>
      </header>

      <article className="invoice">
        <header className="invoice__header">
          <div className="invoice__brand">
            <BrandLogo size="lg" />
            <div>
              <p>{company.tagline}</p>
              {company.address ? <p>{company.address}</p> : null}
              <p>
                هاتف{" "}
                <span dir="ltr">{company.phone}</span>
              </p>
            </div>
          </div>
          <div className="invoice__meta">
            <p className="invoice__label">فاتورة</p>
            <p className="invoice__number">{order.invoiceNumber}</p>
            <p>التاريخ : {formatDate(todayISO())}</p>
            <p>الطلب : {formatDate(order.orderDate)}</p>
          </div>
        </header>

        <section className="invoice__parties">
          <div>
            <p className="invoice__label">الزبون</p>
            <p className="invoice__client">{order.clientName}</p>
            {order.address && <p>{order.address}</p>}
            {order.phone && (
              <p>
                هاتف <span dir="ltr">{order.phone}</span>
              </p>
            )}
          </div>
          <div>
            <p className="invoice__label">المشروع</p>
            <p>{MODEL_LABELS[order.model]}</p>
            <p>المرحلة : {STAGE_LABELS[order.stage]}</p>
            {order.finishDate && <p>الإنهاء : {formatDate(order.finishDate)}</p>}
          </div>
        </section>

        <table className="invoice__table">
          <thead>
            <tr>
              <th>البيان</th>
              <th>الكمية</th>
              <th>المبلغ</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                أشغال {MODEL_LABELS[order.model]}
                {order.address ? ` — ${order.address}` : ""}
              </td>
              <td>1</td>
              <td className="font-mono">{formatDA(order.total)}</td>
            </tr>
          </tbody>
        </table>

        <section className="invoice__totals">
          <div className="invoice__total-row">
            <span>المجموع</span>
            <strong className="font-mono">{formatDA(order.total)}</strong>
          </div>
          <div className="invoice__total-row">
            <span>المدفوعات</span>
            <strong className="font-mono">{formatDA(paid)}</strong>
          </div>
          <div className="invoice__total-row invoice__total-row--emph">
            <span>المتبقي للدفع</span>
            <strong className="font-mono">{formatDA(reste)}</strong>
          </div>
        </section>

        {order.payments.length > 0 && (
          <section className="invoice__payments">
            <p className="invoice__label">سجل الدفعات</p>
            <ul>
              {order.payments.map((p) => (
                <li key={p.id}>
                  {formatDate(p.date)} — {formatDA(p.amount)}
                  {p.note ? ` (${p.note})` : ""}
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="invoice__footer">
          <p>
            شكراً لثقتكم. لأي استفسار: <span dir="ltr">{company.phone}</span>
          </p>
          <p className="invoice__stamp">
            {company.acronym} — {company.name}
          </p>
        </footer>
      </article>
    </div>
  );
}
