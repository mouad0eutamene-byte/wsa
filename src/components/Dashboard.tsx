"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  Clock,
  FilePlus2,
  Hammer,
  Inbox,
  Plus,
  Search,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MODEL_LABELS, STAGE_LABELS } from "@/lib/constants";
import { formatDA, formatDate } from "@/lib/format";
import { paidAmount, remainingAmount, type WorkStage } from "@/lib/types";
import { DashboardCharts } from "./DashboardCharts";

function paymentStatus(total: number, paid: number) {
  if (total <= 0) return "none" as const;
  if (paid >= total) return "full" as const;
  if (paid > 0) return "partial" as const;
  return "none" as const;
}

export function Dashboard() {
  const { orders, ready } = useApp();
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<WorkStage | "ALL">("ALL");

  const stats = useMemo(() => {
    const active = orders.filter((o) => o.stage !== "termine");
    const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
    const collected = orders.reduce((s, o) => s + paidAmount(o), 0);
    const outstanding = orders.reduce((s, o) => s + remainingAmount(o), 0);
    const collectedPct =
      totalRevenue > 0 ? ((collected / totalRevenue) * 100).toFixed(1) : "0";
    const remainingPct =
      totalRevenue > 0 ? ((outstanding / totalRevenue) * 100).toFixed(1) : "0";
    return {
      clients: orders.length,
      active: active.length,
      totalRevenue,
      collected,
      outstanding,
      collectedPct,
      remainingPct,
    };
  }, [orders]);

  const recent = useMemo(() => {
    let list = [...orders].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );

    if (stageFilter !== "ALL") {
      list = list.filter((o) => o.stage === stageFilter);
    }

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.clientName.toLowerCase().includes(q) ||
          MODEL_LABELS[o.model].toLowerCase().includes(q) ||
          STAGE_LABELS[o.stage].toLowerCase().includes(q),
      );
    }

    return list.slice(0, 8);
  }, [orders, stageFilter, query]);

  if (!ready) {
    return <p className="muted">جاري التحميل…</p>;
  }

  const ordersPanel = (
    <section className="panel" style={{ display: "flex", flexDirection: "column" }}>
      <div className="panel__head">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
            <h2>آخر الطلبات</h2>
            {stageFilter !== "ALL" ? (
              <span className="dash-orders__pill">
                مرحلة: {STAGE_LABELS[stageFilter]}
              </span>
            ) : null}
          </div>
          <p className="panel__sub">أحدث طلبات الزبائن وحالة التصنيع والدفع</p>
        </div>
        <Link href="/clients" className="link" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.75rem" }}>
          <span>عرض الكل</span>
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
        </Link>
      </div>

      {recent.length === 0 ? (
        <div className="empty-orders">
          <div className="empty-orders__icon" aria-hidden>
            <Inbox className="w-6 h-6" />
          </div>
          <p className="empty-orders__title">لا توجد طلبات مسجلة حالياً</p>
          <p className="empty-orders__hint">
            ابدأ بإضافة زبون جديد أو إنشاء ديفي لمتابعة مشاريع الورشة
          </p>
          <Link
            href="/clients?new=1"
            className="btn btn--primary"
            style={{ marginTop: "1rem", fontSize: "0.75rem" }}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden />
            إضافة أول طلب
          </Link>
        </div>
      ) : (
        <>
          <div className="table-wrap desktop-only" style={{ flex: 1, marginInline: "-1.5rem", paddingInline: "1.5rem" }}>
            <table className="data-table" style={{ minWidth: 560 }}>
              <thead>
                <tr>
                  <th>الزبون</th>
                  <th>نوع المشروع</th>
                  <th>المرحلة</th>
                  <th>المبلغ الإجمالي</th>
                  <th>حالة الدفع</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((o) => {
                  const paid = paidAmount(o);
                  const status = paymentStatus(o.total, paid);
                  return (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/clients/${o.id}`} className="link-strong">
                          {o.clientName}
                        </Link>
                        <div className="muted" style={{ fontSize: "0.72rem", marginTop: 2 }}>
                          {formatDate(o.orderDate)}
                        </div>
                      </td>
                      <td>{MODEL_LABELS[o.model]}</td>
                      <td>
                        <span className={`badge badge--${o.stage}`}>
                          {STAGE_LABELS[o.stage]}
                        </span>
                      </td>
                      <td className="font-mono">{formatDA(o.total)}</td>
                      <td>
                        {status === "full" ? (
                          <span className="pay-badge pay-badge--full">
                            <span className="pay-badge__dot" />
                            خالص 100%
                          </span>
                        ) : status === "partial" ? (
                          <span className="pay-badge pay-badge--partial">
                            <span className="pay-badge__dot" />
                            جزئي · {formatDA(remainingAmount(o))}
                          </span>
                        ) : (
                          <span className="pay-badge pay-badge--none">
                            <span className="pay-badge__dot" />
                            غير مدفوع
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="list-cards mobile-only">
            {recent.map((o) => {
              const remaining = remainingAmount(o);
              const status = paymentStatus(o.total, paidAmount(o));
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
                    <span className={`badge badge--${o.stage}`}>
                      {STAGE_LABELS[o.stage]}
                    </span>
                  </div>
                  <dl className="list-card__grid list-card__grid--2">
                    <div>
                      <dt>المجموع</dt>
                      <dd className="font-mono">{formatDA(o.total)}</dd>
                    </div>
                    <div>
                      <dt>الدفع</dt>
                      <dd>
                        {status === "full"
                          ? "خالص"
                          : status === "partial"
                            ? `متبقي ${formatDA(remaining)}`
                            : "غير مدفوع"}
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
  );

  return (
    <div className="page">
      <header className="page-header-bar">
        <div>
          <div className="page-header-bar__live">
            <span className="page-header-bar__live-dot" aria-hidden />
            <span>نظرة عامة</span>
          </div>
          <h1 className="page__title">لوحة التحكم</h1>
        </div>

        <div className="page-header-bar__actions">
          <div className="dash-search">
            <Search aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث عن زبون أو مشروع..."
              aria-label="بحث عن زبون أو مشروع"
            />
          </div>
          <Link href="/devis" className="btn btn--secondary">
            <FilePlus2 className="w-4 h-4" style={{ color: "#d97706" }} aria-hidden />
            + ديفي جديد
          </Link>
          <Link href="/clients?new=1" className="btn btn--primary">
            <UserPlus className="w-4 h-4" style={{ color: "#34d399" }} aria-hidden />
            + زبون جديد
          </Link>
        </div>
      </header>

      <section className="stat-strip" aria-label="المؤشرات الرئيسية">
        <article className="stat">
          <div className="stat__top">
            <p className="stat__label">الزبائن</p>
            <div className="stat__icon" aria-hidden>
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="stat__row">
            <p className="stat__value">{stats.clients}</p>
            <span className="stat__badge">إجمالي المسجّلين</span>
          </div>
          <p className="stat__hint">إجمالي الزبائن المسجلين بالورشة</p>
        </article>

        <article className="stat">
          <div className="stat__top">
            <p className="stat__label">قيد التنفيذ</p>
            <div className="stat__icon stat__icon--blue" aria-hidden>
              <Hammer className="w-4 h-4" />
            </div>
          </div>
          <div className="stat__row">
            <p className="stat__value">{stats.active}</p>
            <span className="stat__badge stat__badge--blue">
              {stats.active > 0 ? "نشط في الورشة" : "متوقف حالياً"}
            </span>
          </div>
          <p className="stat__hint">مشاريع في مراحل القياس، التصنيع والتركيب</p>
        </article>

        <article className="stat">
          <div className="stat__top">
            <p className="stat__label">رقم الأعمال</p>
            <div className="stat__icon stat__icon--dark" aria-hidden>
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="stat__row">
            <p className="stat__value font-mono">{formatDA(stats.totalRevenue)}</p>
          </div>
          <div className="stat__foot">
            <p className="stat__hint" style={{ margin: 0 }}>
              إجمالي قيمة العقود
            </p>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#475569" }}>
              100%
            </span>
          </div>
        </article>

        <article className="stat stat--accent-ok">
          <div className="stat__top">
            <p className="stat__label">محصّل</p>
            <div className="stat__icon stat__icon--ok" aria-hidden>
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="stat__row">
            <p className="stat__value font-mono text-ok">
              {formatDA(stats.collected)}
            </p>
          </div>
          <div className="stat__foot">
            <p className="stat__hint" style={{ margin: 0 }}>
              الدفعات المستلمة
            </p>
            <span className="stat__badge stat__badge--ok">{stats.collectedPct}%</span>
          </div>
        </article>

        <article className="stat stat--accent-warn">
          <div className="stat__top">
            <p className="stat__label">متبقي للدفع</p>
            <div className="stat__icon stat__icon--warn" aria-hidden>
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="stat__row">
            <p className="stat__value font-mono text-warn">
              {formatDA(stats.outstanding)}
            </p>
          </div>
          <div className="stat__foot">
            <p className="stat__hint" style={{ margin: 0 }}>
              مستحقات عند التسليم
            </p>
            <span className="stat__badge stat__badge--warn">
              {stats.remainingPct}%
            </span>
          </div>
        </article>
      </section>

      <DashboardCharts
        orders={orders}
        stageFilter={stageFilter}
        onStageFilter={setStageFilter}
        ordersPanel={ordersPanel}
      />
    </div>
  );
}
