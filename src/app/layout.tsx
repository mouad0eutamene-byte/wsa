import type { Metadata, Viewport } from "next";
import { Cairo, IBM_Plex_Mono } from "next/font/google";
import { Suspense } from "react";
import { AppProvider } from "@/context/AppContext";
import { CompanyProvider } from "@/context/CompanyContext";
import { AppShell } from "@/components/AppShell";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { COMPANY } from "@/lib/constants";
import "./globals.css";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  adjustFontFallback: true,
});

const plex = IBM_Plex_Mono({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  applicationName: COMPANY.acronym,
  title: `${COMPANY.name} — إدارة الورشة`,
  description: `${COMPANY.tagline}. متابعة الزبائن وتقدّم الأشغال والفواتير.`,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: COMPANY.acronym,
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#10211c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} ${plex.variable} h-full antialiased`}
    >
      <head>
        {/* Runs early — unregister stale SW (old next/offline cache) then reload once. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(!('serviceWorker'in navigator))return;var K='__wsa_sw_cleared_v2';if(sessionStorage.getItem(K))return;var had=!!navigator.serviceWorker.controller;Promise.all([navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister()}))}),window.caches?caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k)}))}):Promise.resolve()]).then(function(){sessionStorage.setItem(K,'1');if(had)location.reload();});}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-full">
        <ServiceWorkerRegister />
        <OfflineBanner />
        <CompanyProvider>
          <AppProvider>
            <Suspense fallback={<p className="muted" style={{ padding: "2rem" }}>جاري التحميل…</p>}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </AppProvider>
        </CompanyProvider>
      </body>
    </html>
  );
}
