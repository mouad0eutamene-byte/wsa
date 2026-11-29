"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { MODEL_LABELS, STAGE_LABELS } from "@/lib/constants";
import { exportOrdersToExcel } from "@/lib/export-excel";
import { formatDA, formatDate } from "@/lib/format";
import { paidAmount, remainingAmount, type ProjectModel, type WorkStage } from "@/lib/types";
import { ClientForm } from "./ClientForm";

export function ClientsList() {
  const { orders, ready, addOrder, deleteOrder } = useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [modelFilter, setModelFilter] = useState<ProjectModel | "all">("all");
  const [stageFilter, setStageFilter] = useState<WorkStage | "all">("all");
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setFormOpen(true);
    }
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (modelFilter !== "all" && o.model !== modelFilter) return false;
      if (stageFilter !== "all" && o.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        o.clientName.toLowerCase().includes(q) ||
        o.address.toLowerCase().includes(q) ||
        o.phone.includes(q) ||
        o.invoiceNumber.toLowerCase().includes(q)
      );
    });
  }, [orders, query, modelFilter, stageFilter]);

  if (!ready) return <p className="muted">جاري التحميل…</p>;

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">دفتر الزبائن</p>
          <h1 className="page__title">الزبائن</h1>
        </div>
        <div className="page__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => exportOrdersToExcel(filtered)}
          >
            تصدير Excel
          </button>
          <button type="button" className="btn btn--primary" onClick={() => setFormOpen(true)}>
            + زبون جديد
          </button>
        </div>
      </header>

      <div className="toolbar">
        <input
          className="search"
          placeholder="بحث عن زبون، عنوان، هاتف…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          value={modelFilter}
          onChange={(e) => setModelFilter(e.target.value as ProjectModel | "all")}
        >
          <option value="all">كل النماذج</option>
          {(Object.keys(MODEL_LABELS) as ProjectModel[]).map((m) => (
            <option key={m} value={m}>
              {MODEL_LABELS[m]}
            </option>
          ))}
        </select>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as WorkStage | "all")}
        >
          <option value="all">كل المراحل</option>
          {(Object.keys(STAGE_LABELS) as WorkStage[]).map((s) => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <section className="panel">
        {filtered.length === 0 ? (
          <p className="empty-cell">لا يوجد زبائن. أضف طلباً للبدء.</p>
        ) : (
          <>
            <div className="table-wrap desktop-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>الزبون</th>
                    <th>النموذج</th>
                    <th>المجموع</th>
                    <th>المدفوع</th>
                    <th>المتبقي</th>
                    <th>تاريخ الطلب</th>
                    <th>تاريخ الإنهاء</th>
                    <th>العنوان</th>
                    <th>الهاتف</th>
                    <th>المرحلة</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/clients/${o.id}`} className="link-strong">
                          {o.clientName}
                        </Link>
                      </td>
                      <td>{MODEL_LABELS[o.model]}</td>
                      <td className="font-mono">{formatDA(o.total)}</td>
                      <td className="font-mono">{formatDA(paidAmount(o))}</td>
                      <td className="font-mono">{formatDA(remainingAmount(o))}</td>
                      <td>{formatDate(o.orderDate)}</td>
                      <td>{formatDate(o.finishDate)}</td>
                      <td>{o.address || "—"}</td>
                      <td dir="ltr">{o.phone || "—"}</td>
                      <td>
                        <span className={`badge badge--${o.stage}`}>{STAGE_LABELS[o.stage]}</span>
                      </td>
                      <td className="row-actions">
                        <Link href={`/factures/${o.id}`} className="btn btn--sm btn--ghost">
                          فاتورة
                        </Link>
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          onClick={() => {
                            if (confirm(`حذف ${o.clientName}؟`)) deleteOrder(o.id);
                          }}
                        >
                          حذف
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="list-cards mobile-only">
              {filtered.map((o) => {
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

                    {(o.phone || o.address) && (
                      <p className="list-card__extra muted">
                        {o.phone ? <span dir="ltr">{o.phone}</span> : null}
                        {o.phone && o.address ? " · " : null}
                        {o.address || null}
                      </p>
                    )}

                    <div className="list-card__actions">
                      <Link href={`/factures/${o.id}`} className="btn btn--sm btn--ghost">
                        فاتورة
                      </Link>
                      <Link href={`/clients/${o.id}`} className="btn btn--sm btn--primary">
                        فتح
                      </Link>
                      <button
                        type="button"
                        className="btn btn--sm btn--danger"
                        onClick={() => {
                          if (confirm(`حذف ${o.clientName}؟`)) deleteOrder(o.id);
                        }}
                      >
                        حذف
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <ClientForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1") {
            router.replace("/clients");
          }
        }}
        onSubmit={(input) => {
          const order = addOrder(input);
          router.push(`/clients/${order.id}`);
        }}
      />
    </div>
  );
}
