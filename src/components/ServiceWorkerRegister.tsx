"use client";

import { useEffect } from "react";

async function clearClientCaches() {
  if (!("caches" in window)) return;
  const keys = await caches.keys();
  await Promise.all(keys.map((k) => caches.delete(k)));
}

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // Dev: kill any SW + caches so Turbopack chunks never go stale.
    if (process.env.NODE_ENV === "development") {
      void (async () => {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
        await clearClientCaches();
      })();
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* ignore registration failures (e.g. insecure context) */
    });
  }, []);

  return null;
}
