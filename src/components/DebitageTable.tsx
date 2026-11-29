"use client";

import { debitageToCsv, type DebitageSheet } from "@/lib/debitage";

type Props = {
  sheet: DebitageSheet | null | undefined;
  className?: string;
};

export function DebitageTable({ sheet, className }: Props) {
  if (!sheet) {
    return (
      <div className={`debitage-table debitage-table--empty ${className ?? ""}`}>
        <p className="muted">
          لا توجد فيش ديبي بعد — ولّد المعاينة أولاً.
        </p>
      </div>
    );
  }

  function downloadCsv() {
    const csv = debitageToCsv(sheet!);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `debitage_${sheet!.jobId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={`debitage-table ${className ?? ""}`}>
      <div className="debitage-table__toolbar">
        <div className="debitage-table__summary">
          <span>
            نظام: <strong>{sheet.system_type}</strong>
          </span>
          <span>ألواح: {sheet.summary.panelCount}</span>
          <span>بروفيلات: {sheet.summary.profileCount}</span>
          <span>كواكير: {sheet.summary.hardwareLines}</span>
        </div>
        <div className="debitage-table__actions">
          <button type="button" className="btn btn--sm btn--ghost" onClick={downloadCsv}>
            تصدير CSV
          </button>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => window.print()}
          >
            طباعة
          </button>
        </div>
      </div>

      <h3 className="debitage-table__heading">Panneaux</h3>
      <div className="table-wrap desktop-only">
        <table className="data-table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Qté</th>
              <th>L (mm)</th>
              <th>l (mm)</th>
              <th>Ép (mm)</th>
              <th>Matériau</th>
              <th>Chant</th>
            </tr>
          </thead>
          <tbody>
            {sheet.panels.map((p, i) => (
              <tr key={`p-${i}`}>
                <td>{p.name}</td>
                <td>{p.qty}</td>
                <td>{p.length_mm}</td>
                <td>{p.width_mm}</td>
                <td>{p.thickness_mm}</td>
                <td>{p.material}</td>
                <td>{p.chant || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list-cards mobile-only">
        {sheet.panels.map((p, i) => (
          <li key={`p-m-${i}`} className="list-card">
            <div className="list-card__head">
              <p className="list-card__title">{p.name}</p>
              <span className="badge">×{p.qty}</span>
            </div>
            <dl className="list-card__grid">
              <div>
                <dt>L × l</dt>
                <dd className="font-mono">
                  {p.length_mm} × {p.width_mm}
                </dd>
              </div>
              <div>
                <dt>Ép</dt>
                <dd className="font-mono">{p.thickness_mm}</dd>
              </div>
              <div>
                <dt>Matériau</dt>
                <dd>{p.material}</dd>
              </div>
            </dl>
            {p.chant ? <p className="list-card__extra muted">Chant: {p.chant}</p> : null}
          </li>
        ))}
      </ul>

      {sheet.profiles.length > 0 && (
        <>
          <h3 className="debitage-table__heading">Profilés aluminium</h3>
          <div className="table-wrap desktop-only">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Qté</th>
                  <th>Longueur (mm)</th>
                  <th>Profil</th>
                  <th>Matériau</th>
                </tr>
              </thead>
              <tbody>
                {sheet.profiles.map((p, i) => (
                  <tr key={`pr-${i}`}>
                    <td>{p.name}</td>
                    <td>{p.qty}</td>
                    <td>{p.length_mm}</td>
                    <td>{p.profile}</td>
                    <td>{p.material}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="list-cards mobile-only">
            {sheet.profiles.map((p, i) => (
              <li key={`pr-m-${i}`} className="list-card">
                <div className="list-card__head">
                  <p className="list-card__title">{p.name}</p>
                  <span className="badge">×{p.qty}</span>
                </div>
                <dl className="list-card__grid list-card__grid--2">
                  <div>
                    <dt>Longueur</dt>
                    <dd className="font-mono">{p.length_mm} mm</dd>
                  </div>
                  <div>
                    <dt>Profil</dt>
                    <dd>{p.profile}</dd>
                  </div>
                </dl>
                <p className="list-card__extra muted">{p.material}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      {sheet.hardware.length > 0 && (
        <>
          <h3 className="debitage-table__heading">Quincaillerie</h3>
          <div className="table-wrap desktop-only">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Qté</th>
                  <th>Réf</th>
                </tr>
              </thead>
              <tbody>
                {sheet.hardware.map((h, i) => (
                  <tr key={`h-${i}`}>
                    <td>{h.name}</td>
                    <td>{h.qty}</td>
                    <td>{h.ref || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="list-cards mobile-only">
            {sheet.hardware.map((h, i) => (
              <li key={`h-m-${i}`} className="list-card">
                <div className="list-card__head">
                  <p className="list-card__title">{h.name}</p>
                  <span className="badge">×{h.qty}</span>
                </div>
                {h.ref ? <p className="list-card__extra muted font-mono">Réf: {h.ref}</p> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
