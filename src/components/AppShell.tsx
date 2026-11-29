"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { exportOrdersToExcel } from "@/lib/export-excel";
import { useApp } from "@/context/AppContext";
import { useCompany } from "@/context/CompanyContext";
import { BrandLogo } from "./BrandLogo";
import { NavLinks } from "./NavLinks";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { orders, ready } = useApp();
  const { company } = useCompany();
  const [menuOpen, setMenuOpen] = useState(false);

  if (pathname === "/login") {
    return <div className="login-shell">{children}</div>;
  }

  function exportExcel() {
    if (!ready || orders.length === 0) return;
    exportOrdersToExcel(orders);
  }

  return (
    <div className="app-shell">
      <div className="main">
        <header className="topbar">
          <button
            type="button"
            className="menu-toggle"
            aria-label="فتح القائمة"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>
          <div className="topbar__brand">
            <BrandLogo size="sm" />
            <p className="topbar__title">إدارة الورشة</p>
          </div>
          <button type="button" className="btn btn--accent btn--sm" onClick={exportExcel}>
            Excel
          </button>
        </header>
        <div className="main__content">{children}</div>
      </div>

      <aside className={`sidebar ${menuOpen ? "is-open" : ""}`}>
        <div className="brand brand--stacked">
          <BrandLogo size="lg" />
          <div>
            <p className="brand__tag">{company.tagline}</p>
            {company.address ? (
              <p className="brand__tag" style={{ marginTop: "0.25rem", opacity: 0.85 }}>
                {company.address}
              </p>
            ) : null}
          </div>
        </div>

        <NavLinks onNavigate={() => setMenuOpen(false)} />

        <div className="sidebar__foot">
          <button type="button" className="btn btn--ghost btn--block" onClick={exportExcel}>
            تصدير Excel
          </button>
          <form method="post" action="/api/auth/logout">
            <button type="submit" className="btn btn--ghost btn--block">
              تسجيل الخروج
            </button>
          </form>
          <a className="sidebar__phone" href={`tel:${company.phone}`}>
            {company.phone}
          </a>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="إغلاق القائمة"
          onClick={() => setMenuOpen(false)}
        />
      )}
    </div>
  );
}
