"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { COMPANY } from "@/lib/constants";
import { exportOrdersToExcel } from "@/lib/export-excel";
import { useApp } from "@/context/AppContext";
import { BrandLogo } from "./BrandLogo";
import { NavLinks } from "./NavLinks";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { orders, ready } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  if (pathname === "/login") {
    return <div className="main__content">{children}</div>;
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
            onClick={() => setMenuOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>
          <p className="topbar__title">إدارة الورشة</p>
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
            <p className="brand__tag">{COMPANY.tagline}</p>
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
          <a className="sidebar__phone" href={`tel:${COMPANY.phone}`}>
            {COMPANY.phone}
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
