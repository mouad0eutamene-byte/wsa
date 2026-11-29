"use client";

import { useMemo, type ReactNode } from "react";
import {
  AppWindow,
  ChefHat,
  Columns2,
  DoorClosed,
  Info,
  Layers,
  PieChart,
  Shapes,
} from "lucide-react";
import { MODEL_LABELS, STAGE_LABELS, STAGES } from "@/lib/constants";
import { formatDA } from "@/lib/format";
import {
  paidAmount,
  remainingAmount,
  type ClientOrder,
  type ProjectModel,
  type WorkStage,
} from "@/lib/types";

const MODEL_KEYS = Object.keys(MODEL_LABELS) as ProjectModel[];

const MODEL_ICONS: Record<ProjectModel, ReactNode> = {
  cuisine: <ChefHat className="w-3.5 h-3.5" />,
  placard: <DoorClosed className="w-3.5 h-3.5" />,
  fenetre: <AppWindow className="w-3.5 h-3.5" />,
  fenetre_porte: <Columns2 className="w-3.5 h-3.5" />,
  autre: <Shapes className="w-3.5 h-3.5" />,
};

const CIRCUMFERENCE = 2 * Math.PI * 46;

type Props = {
  orders: ClientOrder[];
  stageFilter: WorkStage | "ALL";
  onStageFilter: (stage: WorkStage | "ALL") => void;
  ordersPanel?: ReactNode;
};

export function DashboardCharts({
  orders,
  stageFilter,
  onStageFilter,
  ordersPanel,
}: Props) {
  const stageCounts = useMemo(() => {
    return STAGES.map((stage) => ({
      stage,
      label: STAGE_LABELS[stage],
      count: orders.filter((o) => o.stage === stage).length,
    }));
  }, [orders]);

  const money = useMemo(() => {
    const collected = orders.reduce((s, o) => s + paidAmount(o), 0);
    const outstanding = orders.reduce((s, o) => s + remainingAmount(o), 0);
    const total = collected + outstanding;
    return { collected, outstanding, total };
  }, [orders]);

  const modelStats = useMemo(() => {
    const totalRevenue = Math.max(
      1,
      orders.reduce((s, o) => s + o.total, 0),
    );
    return MODEL_KEYS.map((model) => {
      const matching = orders.filter((o) => o.model === model);
      const revenue = matching.reduce((s, o) => s + o.total, 0);
      return {
        model,
        label: MODEL_LABELS[model],
        count: matching.length,
        revenue,
        widthPct:
          matching.length === 0
            ? 0
            : Math.max(8, Math.round((revenue / totalRevenue) * 100)),
      };
    });
  }, [orders]);

  const maxStage = Math.max(1, ...stageCounts.map((s) => s.count));
  const collectedRatio = money.total > 0 ? money.collected / money.total : 0;
  const collectedDash = collectedRatio * CIRCUMFERENCE;
  const collectedPct = money.total > 0 ? Math.round(collectedRatio * 100) : 0;
  const outstandingPct = money.total > 0 ? 100 - collectedPct : 0;

  return (
    <div className="charts-grid">
      <div className="charts-mid">
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>الطلبات حسب المرحلة</h2>
              <p className="panel__sub">
                تتبع سير العمل في الورشة من الطلب إلى التسليم النهائي
              </p>
            </div>
            <span className="panel__badge">{orders.length} طلب مسجل</span>
          </div>

          <div className="chart-wrap">
            <div className="bar-chart" role="img" aria-label="مخطط أعمدة لمراحل العمل">
              {stageCounts.map((item, i) => {
                const height =
                  orders.length === 0
                    ? 6
                    : Math.max(14, Math.round((item.count / maxStage) * 100));
                const selected = stageFilter === item.stage;
                return (
                  <button
                    key={item.stage}
                    type="button"
                    className={`bar-chart__col ${selected ? "is-selected" : ""}`}
                    onClick={() =>
                      onStageFilter(selected ? "ALL" : item.stage)
                    }
                    title={`${item.label}: ${item.count}`}
                  >
                    <span
                      className={`bar-chart__value ${item.count === 0 ? "is-zero" : ""}`}
                    >
                      {item.count}
                    </span>
                    <div className="bar-chart__track">
                      <div
                        className="bar-chart__bar"
                        data-i={i}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span className="bar-chart__label" data-i={i}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stages-foot">
            <span className="stages-foot__hint">
              <Info className="w-3.5 h-3.5" aria-hidden />
              انقر على أي مرحلة لتصفية جدول آخر الطلبات بالأسفل
            </span>
            {stageFilter !== "ALL" ? (
              <button
                type="button"
                className="link"
                onClick={() => onStageFilter("ALL")}
              >
                إظهار الكل
              </button>
            ) : null}
          </div>
        </section>

        <section className="panel" style={{ display: "flex", flexDirection: "column" }}>
          <div className="panel__head">
            <div>
              <h2>المدفوعات</h2>
              <p className="panel__sub">
                نسبة التحصيل المالي مقابل المستحقات المتبقية
              </p>
            </div>
            <div className="panel__icon" aria-hidden>
              <PieChart className="w-4 h-4" />
            </div>
          </div>

          <div className="donut-layout" style={{ flex: 1 }}>
            <div
              className="donut"
              role="img"
              aria-label="مخطط دائري للمدفوعات"
            >
              <svg viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="14"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={
                    money.total === 0
                      ? `0 ${CIRCUMFERENCE}`
                      : `${CIRCUMFERENCE} ${CIRCUMFERENCE}`
                  }
                />
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={
                    money.total === 0
                      ? `0 ${CIRCUMFERENCE}`
                      : `${collectedDash} ${CIRCUMFERENCE}`
                  }
                  style={{
                    transition:
                      "stroke-dasharray 0.75s cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                />
              </svg>
              <div className="donut__hole">
                <span>الإجمالي</span>
                <strong>{formatDA(money.total)}</strong>
              </div>
            </div>

            <ul className="donut-legend">
              <li className="is-ok">
                <div className="donut-legend__row">
                  <span>
                    <span
                      className="donut-legend__swatch"
                      style={{ background: "#10B981" }}
                    />
                    محصّل
                  </span>
                  <span className="donut-legend__pct">{collectedPct}%</span>
                </div>
                <div className="donut-legend__val font-mono">
                  {formatDA(money.collected)}
                </div>
              </li>
              <li className="is-warn">
                <div className="donut-legend__row">
                  <span>
                    <span
                      className="donut-legend__swatch"
                      style={{ background: "#F59E0B" }}
                    />
                    متبقي
                  </span>
                  <span className="donut-legend__pct">{outstandingPct}%</span>
                </div>
                <div className="donut-legend__val font-mono">
                  {formatDA(money.outstanding)}
                </div>
              </li>
            </ul>
          </div>

          <div className="donut-foot">
            <span>العملة المعتمدة: الدينار الجزائري (DZD)</span>
            <span style={{ fontWeight: 600, color: "#475569" }}>محدّث تلقائياً</span>
          </div>
        </section>
      </div>

      <div className="charts-bottom">
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>حسب نوع المشروع</h2>
              <p className="panel__sub">
                توزيع المشاريع والمداخيل حسب تخصص الورشة
              </p>
            </div>
            <div
              className="panel__icon"
              style={{ background: "#f1f5f9", color: "#475569" }}
              aria-hidden
            >
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <ul className="model-bars">
            {modelStats.map((item, i) => (
              <li key={item.model}>
                <div className="model-bars__meta">
                  <div className="model-bars__left">
                    <span className="model-bars__icon" aria-hidden>
                      {MODEL_ICONS[item.model]}
                    </span>
                    <span className="model-bars__name">{item.label}</span>
                    <span className="model-bars__count">{item.count}</span>
                  </div>
                  <span className="model-bars__amount font-mono">
                    {formatDA(item.revenue)}
                  </span>
                </div>
                <div className="model-bars__track">
                  <div
                    className="model-bars__fill"
                    data-i={i}
                    style={{ width: `${item.widthPct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {ordersPanel}
      </div>
    </div>
  );
}
