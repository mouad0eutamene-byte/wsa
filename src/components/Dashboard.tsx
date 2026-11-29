"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useApp } from "@/context/AppContext";
import { MODEL_LABELS, STAGE_LABELS } from "@/lib/constants";
import { formatDA, formatDate } from "@/lib/format";
import { paidAmount, remainingAmount } from "@/lib/types";
import { DashboardCharts } from "./DashboardCharts";
import { ProgressRail } from "./ProgressRail";

export function Dashboard() {
  const { orders, ready } = useApp();

  const stats = useMemo(() => {
    const active = orders.filter((o) => o.stage !== "termine");
    const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
    const collected = orders.reduce((s, o) => s + paidAmount(o), 0);
    const outstanding = orders.reduce((s, o) => s + remainingAmount(o), 0);
    return {
      clients: orders.length,
      active: active.length,
      totalRevenue,
      collected,
      outstanding,
    };
  }, [orders]);

  const recent = useMemo(
    () => [...orders].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [orders],
  );

  if (!ready) {
    return <p className="muted">جاري التحميل…</p>;
  }

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">نظرة عامة</p>
          <h1 className="page__title">لوحة التحكم</h1>
        </div>
        <Link href="/clients?new=1" className="btn btn--primary">
          + زبون جديد
        </Link>
      </header>

      <section className="stat-strip" aria-label="المؤشرات">
        <article className="stat">
          <p className="stat__label">الزبائن</p>
          <p className="stat__value">{stats.clients}</p>
        </article>
        <article className="stat">
          <p className="stat__label">قيد التنفيذ</p>
          <p className="stat__value">{stats.active}</p>
        </article>
        <article className="stat">
          <p className="stat__label">رقم الأعمال</p>
          <p className="stat__value font-mono">{formatDA(stats.totalRevenue)}</p>
        </article>
        <article className="stat">
          <p className="stat__label">محصّل</p>
          <p className="stat__value font-mono text-ok">{formatDA(stats.collected)}</p>
        </article>
        <article className="stat">
          <p className="stat__label">متبقي للدفع</p>
          <p className="stat__value font-mono text-warn">{formatDA(stats.outstanding)}</p>
        </article>
      </section>

      <DashboardCharts orders={orders} />

      <section className="panel">
        <div className="panel__head">
          <h2>آخر الطلبات</h2>
          <Link href="/clients" className="link">
            عرض الكل
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="empty-cell">لا توجد طلبات بعد.</p>
        ) : (
          <>
            <div className="table-wrap desktop-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>الزبون</th>
                    <th>النموذج</th>
                    <th>المجموع</th>
                    <th>المتبقي</th>
                    <th>المرحلة</th>
                    <th>التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/clients/${o.id}`} className="link-strong">
                          {o.clientName}
                        </Link>
                      </td>
                      <td>{MODEL_LABELS[o.model]}</td>
                      <td className="font-mono">{formatDA(o.total)}</td>
                      <td className="font-mono">{formatDA(remainingAmount(o))}</td>
                      <td>
                        <span className={`badge badge--${o.stage}`}>{STAGE_LABELS[o.stage]}</span>
                      </td>
                      <td>{formatDate(o.orderDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="list-cards mobile-only">
              {recent.map((o) => {
                const remaining = remainingAmount(o);
                return (
                  <li key={o.id} className="list-card">
                    <div className="list-card__head">
                      <div>
                        <Link href={`/clients/${o.id}`} className="list-card__title">
                          {o.clientName}
                        </Link>
                        <p className="list-card__meta muted">
                          {MODEL_LABELS[o.model]} · {formatDate(o.orderDate)}
                        </p>
                      </div>
                      <span className={`badge badge--${o.stage}`}>{STAGE_LABELS[o.stage]}</span>
                    </div>
                    <dl className="list-card__grid list-card__grid--2">
                      <div>
                        <dt>المجموع</dt>
                        <dd className="font-mono">{formatDA(o.total)}</dd>
                      </div>
                      <div>
                        <dt>متبقي</dt>
                        <dd className={`font-mono ${remaining > 0 ? "text-warn" : "text-ok"}`}>
                          {formatDA(remaining)}
                        </dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>تقدم الورشة</h2>
          <Link href="/atelier" className="link">
            لوحة الورشة
          </Link>
        </div>
        <ul className="dash-progress">
          {orders
            .filter((o) => o.stage !== "termine")
            .slice(0, 4)
            .map((o) => (
              <li key={o.id}>
                <div className="dash-progress__meta">
                  <Link href={`/clients/${o.id}`} className="link-strong">
                    {o.clientName}
                  </Link>
                  <span className="muted">{MODEL_LABELS[o.model]}</span>
                </div>
                <ProgressRail stage={o.stage} compact />
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
