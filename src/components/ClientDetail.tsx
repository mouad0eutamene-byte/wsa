"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { MODEL_LABELS, STAGE_LABELS } from "@/lib/constants";
import { formatDA, formatDate, todayISO } from "@/lib/format";
import { paidAmount, remainingAmount, type ProjectModel, type WorkStage } from "@/lib/types";
import { ProgressRail } from "./ProgressRail";
import { KitchenDesigner } from "./KitchenDesigner";
import { ClientAttendanceLog } from "./workers/ClientAttendanceLog";
import { ProjectWorkerAssignment } from "./workers/ProjectWorkerAssignment";

export function ClientDetail({ id }: { id: string }) {
  const { orders, ready, updateOrder, setStage, addPayment, removePayment, deleteOrder } =
    useApp();
  const order = useMemo(() => orders.find((o) => o.id === id), [orders, id]);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");

  if (!ready) return <p className="muted">جاري التحميل…</p>;
  if (!order) {
    return (
      <div className="page">
        <p>الزبون غير موجود.</p>
        <Link href="/clients" className="link">
          العودة إلى الزبائن
        </Link>
      </div>
    );
  }

  const paid = paidAmount(order);
  const reste = remainingAmount(order);

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">
            <Link href="/clients" className="link">
              الزبائن
            </Link>{" "}
            / {order.invoiceNumber}
          </p>
          <h1 className="page__title">{order.clientName}</h1>
        </div>
        <div className="page__actions">
          {order.linkedQuoteIds?.[0] && (
            <Link href={`/devis/${order.linkedQuoteIds[0]}`} className="btn btn--ghost">
              عرض الديفي
            </Link>
          )}
          <Link href={`/factures/${order.id}`} className="btn btn--accent">
            إنشاء فاتورة
          </Link>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => {
              if (confirm("حذف هذا الزبون؟")) {
                deleteOrder(order.id);
                window.location.href = "/clients";
              }
            }}
          >
            حذف
          </button>
        </div>
      </header>

      <section className="panel">
        <div className="panel__head">
          <h2>تقدم الأشغال</h2>
          <span className={`badge badge--${order.stage}`}>{STAGE_LABELS[order.stage]}</span>
        </div>
        <ProgressRail stage={order.stage} onChange={(s) => setStage(order.id, s)} />
        <label className="field" style={{ marginTop: "1rem" }}>
          <span>ملاحظة المرحلة</span>
          <input
            value={order.stageNote}
            onChange={(e) => updateOrder(order.id, { stageNote: e.target.value })}
            placeholder="مثال: الأبواب في الورشة، بانتظار مقابض…"
          />
        </label>
      </section>

      <div className="detail-grid">
        <section className="panel">
          <div className="panel__head">
            <h2>المعلومات</h2>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>الاسم</span>
              <input
                value={order.clientName}
                onChange={(e) => updateOrder(order.id, { clientName: e.target.value })}
              />
            </label>
            <label className="field">
              <span>الهاتف</span>
              <input
                value={order.phone}
                onChange={(e) => updateOrder(order.id, { phone: e.target.value })}
                dir="ltr"
              />
            </label>
            <label className="field field--full">
              <span>العنوان</span>
              <input
                value={order.address}
                onChange={(e) => updateOrder(order.id, { address: e.target.value })}
              />
            </label>
            <label className="field">
              <span>النموذج</span>
              <select
                value={order.model}
                onChange={(e) =>
                  updateOrder(order.id, { model: e.target.value as ProjectModel })
                }
              >
                {(Object.keys(MODEL_LABELS) as ProjectModel[]).map((m) => (
                  <option key={m} value={m}>
                    {MODEL_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>المرحلة</span>
              <select
                value={order.stage}
                onChange={(e) => setStage(order.id, e.target.value as WorkStage)}
              >
                {(Object.keys(STAGE_LABELS) as WorkStage[]).map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>المجموع (دج)</span>
              <input
                type="number"
                min={0}
                value={order.total}
                onChange={(e) =>
                  updateOrder(order.id, { total: Number(e.target.value) || 0 })
                }
                dir="ltr"
              />
            </label>
            <label className="field">
              <span>تاريخ الطلب</span>
              <input
                type="date"
                value={order.orderDate}
                onChange={(e) => updateOrder(order.id, { orderDate: e.target.value })}
                dir="ltr"
              />
            </label>
            <label className="field">
              <span>تاريخ الإنهاء</span>
              <input
                type="date"
                value={order.finishDate}
                onChange={(e) => updateOrder(order.id, { finishDate: e.target.value })}
                dir="ltr"
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>المدفوعات</h2>
          </div>
          <div className="money-summary">
            <div>
              <p className="stat__label">المجموع</p>
              <p className="font-mono">{formatDA(order.total)}</p>
            </div>
            <div>
              <p className="stat__label">مدفوع</p>
              <p className="font-mono text-ok">{formatDA(paid)}</p>
            </div>
            <div>
              <p className="stat__label">المتبقي</p>
              <p className="font-mono text-warn">{formatDA(reste)}</p>
            </div>
          </div>

          <ul className="payment-list">
            {order.payments.length === 0 && (
              <li className="muted">لا توجد دفعات مسجّلة.</li>
            )}
            {order.payments.map((p) => (
              <li key={p.id}>
                <div>
                  <strong className="font-mono">{formatDA(p.amount)}</strong>
                  <span className="muted">
                    {" "}
                    · {formatDate(p.date)} · {p.note}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  onClick={() => removePayment(order.id, p.id)}
                >
                  إزالة
                </button>
              </li>
            ))}
          </ul>

          <form
            className="pay-form"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Number(payAmount);
              if (amount <= 0) return;
              addPayment(order.id, amount, payNote, todayISO());
              setPayAmount("");
              setPayNote("");
            }}
          >
            <input
              type="number"
              min={1}
              placeholder="المبلغ دج"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              required
              dir="ltr"
            />
            <input
              placeholder="ملاحظة (دفعة، رصيد…)"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
            />
            <button type="submit" className="btn btn--primary">
              إضافة دفعة
            </button>
          </form>
        </section>
      </div>

      {order.model === "cuisine" && (
        <ProjectWorkerAssignment
          projectId={order.id}
          projectLabel={`${order.clientName} — ${order.invoiceNumber}`}
        />
      )}

      <ClientAttendanceLog projectId={order.id} />

      {(order.model === "cuisine" || order.model === "placard") && (
        <KitchenDesigner
          orderId={order.id}
          initialConfig={{
            system_type:
              order.model === "placard" ? "dressing" : "cuisine",
            ...order.kitchenConfig,
          }}
          initialLayout={order.kitchenLayout}
          initialDebitage={order.kitchenDebitage}
          onSaved={(patch) => updateOrder(order.id, patch)}
        />
      )}

      {!!order.linkedQuoteIds?.length && (
        <section className="panel">
          <div className="panel__head">
            <h2>الديفي المرتبط</h2>
          </div>
          <ul>
            {order.linkedQuoteIds.map((quoteId) => (
              <li key={quoteId}>
                <Link href={`/devis/${quoteId}`} className="link-strong">
                  {quoteId}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
