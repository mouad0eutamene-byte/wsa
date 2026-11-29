"use client";

import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { MODEL_LABELS } from "@/lib/constants";
import { formatDA, formatDate } from "@/lib/format";
import { paidAmount, remainingAmount } from "@/lib/types";

export function InvoiceList() {
  const { orders, ready } = useApp();

  if (!ready) return <p className="muted">جاري التحميل…</p>;

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">المستندات</p>
          <h1 className="page__title">الفواتير</h1>
        </div>
      </header>

      <section className="panel">
        {orders.length === 0 ? (
          <p className="empty-cell">لا توجد فواتير بعد.</p>
        ) : (
          <>
            <div className="table-wrap desktop-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>رقم الفاتورة</th>
                    <th>الزبون</th>
                    <th>النموذج</th>
                    <th>المجموع</th>
                    <th>مدفوع</th>
                    <th>المتبقي</th>
                    <th>التاريخ</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="font-mono">{o.invoiceNumber}</td>
                      <td>{o.clientName}</td>
                      <td>{MODEL_LABELS[o.model]}</td>
                      <td className="font-mono">{formatDA(o.total)}</td>
                      <td className="font-mono">{formatDA(paidAmount(o))}</td>
                      <td className="font-mono">{formatDA(remainingAmount(o))}</td>
                      <td>{formatDate(o.orderDate)}</td>
                      <td>
                        <Link href={`/factures/${o.id}`} className="btn btn--sm btn--primary">
                          فتح
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="list-cards mobile-only">
              {orders.map((o) => {
                const remaining = remainingAmount(o);
                return (
                  <li key={o.id} className="list-card">
                    <div className="list-card__head">
                      <div>
                        <p className="list-card__title">{o.clientName}</p>
                        <p className="list-card__meta muted font-mono">{o.invoiceNumber}</p>
                      </div>
                      <span className="badge">{MODEL_LABELS[o.model]}</span>
                    </div>

                    <dl className="list-card__grid">
                      <div>
                        <dt>المجموع</dt>
                        <dd className="font-mono">{formatDA(o.total)}</dd>
                      </div>
                      <div>
                        <dt>مدفوع</dt>
                        <dd className="font-mono">{formatDA(paidAmount(o))}</dd>
                      </div>
                      <div>
                        <dt>متبقي</dt>
                        <dd className={`font-mono ${remaining > 0 ? "text-warn" : "text-ok"}`}>
                          {formatDA(remaining)}
                        </dd>
                      </div>
                    </dl>

                    <div className="list-card__actions list-card__actions--spread">
                      <span className="muted">{formatDate(o.orderDate)}</span>
                      <Link href={`/factures/${o.id}`} className="btn btn--sm btn--primary">
                        فتح الفاتورة
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
