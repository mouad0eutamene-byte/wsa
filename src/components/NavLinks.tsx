"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  FileSpreadsheet,
  Hammer,
  HardHat,
  LayoutDashboard,
  Receipt,
  Settings,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";

const NAV: Array<{
  href: string;
  label: string;
  icon: ReactNode;
  badge?: "clients" | "atelier";
}> = [
  {
    href: "/",
    label: "لوحة التحكم",
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    href: "/clients",
    label: "الزبائن",
    icon: <Users className="w-4 h-4" />,
    badge: "clients",
  },
  {
    href: "/workers",
    label: "العمال",
    icon: <HardHat className="w-4 h-4" />,
  },
  {
    href: "/atelier",
    label: "الورشة",
    icon: <Hammer className="w-4 h-4" />,
    badge: "atelier",
  },
  {
    href: "/devis",
    label: "الديفي",
    icon: <FileSpreadsheet className="w-4 h-4" />,
  },
  {
    href: "/factures",
    label: "الفواتير",
    icon: <Receipt className="w-4 h-4" />,
  },
  {
    href: "/settings",
    label: "الإعدادات",
    icon: <Settings className="w-4 h-4" />,
  },
];

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { orders } = useApp();
  // Defer active styling until after mount so SSR HTML matches the first client paint.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const clientsCount = orders.length;
  const atelierCount = orders.filter((o) => o.stage !== "termine").length;

  return (
    <nav className="nav" aria-label="القائمة الرئيسية">
      {NAV.map((item) => {
        const active =
          ready &&
          (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));

        let badge: ReactNode = null;
        if (item.badge === "clients" && clientsCount > 0) {
          badge = (
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 600,
                padding: "0.1rem 0.5rem",
                borderRadius: 999,
                background: "#1e293b",
                color: "#cbd5e1",
              }}
            >
              {clientsCount}
            </span>
          );
        } else if (item.badge === "atelier" && atelierCount > 0) {
          badge = (
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 600,
                padding: "0.1rem 0.5rem",
                borderRadius: 999,
                background: "rgba(245, 158, 11, 0.2)",
                color: "#fcd34d",
              }}
            >
              {atelierCount}
            </span>
          );
        } else if (active) {
          badge = <span className="nav__dot" aria-hidden />;
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`nav__link ${active ? "is-active" : ""}`}
            onClick={onNavigate}
          >
            <span className="nav__link-main">
              <span className="nav__icon" aria-hidden>
                {item.icon}
              </span>
              {item.label}
            </span>
            {badge}
          </Link>
        );
      })}
    </nav>
  );
}
