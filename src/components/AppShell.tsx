"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Download, LogOut, Phone } from "lucide-react";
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
        <div className="sidebar__top">
          <div className="brand brand--stacked">
            <BrandLogo size="md" />
            <div style={{ position: "relative", zIndex: 1 }}>
              <p className="brand__acronym">{company.acronym}</p>
              <p className="brand__name">{company.name}</p>
            </div>
          </div>
          <p className="brand__tag">{company.tagline}</p>
          <NavLinks onNavigate={() => setMenuOpen(false)} />
        </div>

        <div className="sidebar__foot">
          <button type="button" className="btn btn--ghost btn--block" onClick={exportExcel}>
            <Download className="w-4 h-4" aria-hidden />
            تصدير Excel
          </button>
          <form method="post" action="/api/auth/logout">
            <button type="submit" className="btn btn--logout btn--block">
              <LogOut className="w-4 h-4" aria-hidden />
              تسجيل الخروج
            </button>
          </form>
          <a className="sidebar__phone" href={`tel:${company.phone}`}>
            <Phone aria-hidden />
            <span dir="ltr">{company.phone}</span>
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
