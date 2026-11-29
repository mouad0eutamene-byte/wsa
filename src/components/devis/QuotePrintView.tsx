import Link from "next/link";
import { formatDA, formatDate, todayISO } from "@/lib/format";
import { formatLength, formatSize } from "@/lib/devis/calculations";
import { getPriceSettings, getQuote } from "@/lib/devis/repository";
import { getPlatformCompany } from "@/lib/platform/repository";
import { setCompany } from "@/lib/platform/company";
import { BrandLogo } from "@/components/BrandLogo";
import { OpeningDrawing } from "./OpeningDrawing";
import { PrintButton } from "./PrintButton";

function drawingVariant(productKey: string): "simple" | "sliding" | "door" | "veranda" {
  if (productKey === "window_sliding") return "sliding";
  if (productKey.startsWith("door")) return "door";
  if (productKey === "veranda") return "veranda";
  return "simple";
}

export async function QuotePrintView({ id }: { id: string }) {
  const [quote, company, prices] = await Promise.all([
    getQuote(id),
    getPlatformCompany(),
    getPriceSettings(),
  ]);
  setCompany(company);
  const dimUnit = prices?.dimensionUnit === "cm" ? "cm" : "m";

  if (!quote) {
    return (
      <div className="page">
        <p>الديفي غير موجود.</p>
        <Link href="/devis" className="link">
          العودة
        </Link>
      </div>
    );
  }

  return (
    <div className="page invoice-page">
      <header className="page__header no-print">
        <div>
          <p className="eyebrow">
            <Link href="/devis" className="link">
              الديفي
            </Link>{" "}
            / {quote.quoteNumber}
          </p>
          <h1 className="page__title">Devis</h1>
        </div>
        <div className="page__actions">
          <Link href={`/devis/${quote.id}`} className="btn btn--ghost">
            تعديل
          </Link>
          <PrintButton />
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
                هاتف <span dir="ltr">{company.phone}</span>
              </p>
            </div>
          </div>
          <div className="invoice__meta">
            <p className="invoice__label">Devis</p>
            <p className="invoice__number">{quote.quoteNumber}</p>
            <p>التاريخ : {formatDate(todayISO())}</p>
          </div>
        </header>

        <section className="invoice__parties">
          <div>
            <p className="invoice__label">الزبون</p>
            <p className="invoice__client">{quote.clientName}</p>
            {quote.address && <p>{quote.address}</p>}
            {quote.phone && (
              <p>
                هاتف <span dir="ltr">{quote.phone}</span>
              </p>
            )}
          </div>
          <div>
            {quote.notes && <p>{quote.notes}</p>}
          </div>
        </section>

        <table className="invoice__table">
          <thead>
            <tr>
              <th>البيان</th>
              <th>الرسم / التفاصيل</th>
              <th>المبلغ</th>
            </tr>
          </thead>
          <tbody>
            {quote.lines.map((line) => {
              const b = line.breakdown ?? {};
              const key = String(b.productKey ?? "");
              return (
                <tr key={line.id}>
                  <td>
                    <strong>{line.description}</strong>
                    {line.widthM && line.heightM ? (
                      <div style={{ fontSize: "0.85rem", color: "var(--ink-soft)" }}>
                        {formatSize(line.widthM, line.heightM, dimUnit)}
                        {line.quantity > 1 ? ` · ×${line.quantity}` : ""}
                      </div>
                    ) : null}
                  </td>
                  <td style={{ fontSize: "0.88rem" }}>
                    {line.lineKind === "opening" && line.widthM && line.heightM ? (
                      <OpeningDrawing
                        widthM={line.widthM}
                        heightM={line.heightM}
                        barsAlongWidth={Number(b.barsAlongWidth ?? 2)}
                        barsAlongHeight={Number(b.barsAlongHeight ?? 2)}
                        variant={drawingVariant(key)}
                      />
                    ) : null}
                    {line.lineKind === "kitchen" ? (
                      <>
                        <div>
                          سفلي {formatLength(Number(b.bottomM ?? 0), dimUnit)} ·{" "}
                          {formatDA(Number(b.bottomTotal ?? 0))}
                        </div>
                        <div>
                          علوي {formatLength(Number(b.topM ?? 0), dimUnit)} ·{" "}
                          {formatDA(Number(b.topTotal ?? 0))}
                        </div>
                        <div>
                          دبلور {formatLength(Number(b.doubleurM ?? 0), dimUnit)} ·{" "}
                          {formatDA(Number(b.doubleurTotal ?? 0))}
                        </div>
                      </>
                    ) : line.lineKind === "volet" ? (
                      <div>
                        {Number(b.areaM2 ?? 0).toFixed(3)} م² ×{" "}
                        {formatDA(Number(b.voletPricePerM2 ?? 0))}
                      </div>
                    ) : line.lineKind === "opening" ? (
                      <>
                        <div>ألمنيوم: {formatDA(Number(b.aluminium ?? 0))}</div>
                        <div>
                          {String(b.fillLabel ?? "ملء")}: {formatDA(Number(b.fill ?? 0))}
                        </div>
                      </>
                    ) : (
                      formatDA(line.unitPrice)
                    )}
                  </td>
                  <td className="font-mono">{formatDA(line.lineTotal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <section className="invoice__totals">
          <div className="invoice__total-row">
            <span>المجموع الفرعي</span>
            <strong className="font-mono">{formatDA(quote.subtotal)}</strong>
          </div>
          <div className="invoice__total-row">
            <span>تخفيض</span>
            <strong className="font-mono">{formatDA(quote.discount)}</strong>
          </div>
          <div className="invoice__total-row invoice__total-row--emph">
            <span>الإجمالي</span>
            <strong className="font-mono">{formatDA(quote.total)}</strong>
          </div>
        </section>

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
