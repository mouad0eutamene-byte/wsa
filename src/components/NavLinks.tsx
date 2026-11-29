"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV = [
  { href: "/", label: "لوحة التحكم", icon: "◈" },
  { href: "/clients", label: "الزبائن", icon: "◎" },
  { href: "/workers", label: "العمال", icon: "◉" },
  { href: "/atelier", label: "الورشة", icon: "▣" },
  { href: "/devis", label: "الديفي", icon: "✦" },
  { href: "/factures", label: "الفواتير", icon: "☰" },
  { href: "/settings", label: "الإعدادات", icon: "⚙" },
];

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  // Defer active styling until after mount so SSR HTML matches the first client paint.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <nav className="nav" aria-label="القائمة الرئيسية">
      {NAV.map((item) => {
        const active =
          ready &&
          (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`nav__link ${active ? "is-active" : ""}`}
            onClick={onNavigate}
          >
            <span className="nav__icon" aria-hidden>
              {item.icon}
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
