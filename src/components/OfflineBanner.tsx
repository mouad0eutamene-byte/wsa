"use client";

import { useEffect, useState } from "react";
import {
  ATTENDANCE_OFFLINE_EVENT,
  getPendingAttendanceCount,
} from "@/lib/workers/offline-attendance";
import { flushAttendanceQueue } from "@/lib/workers/sync-attendance";

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const syncOnline = () => setOffline(!navigator.onLine);
    const syncPending = () => setPendingCount(getPendingAttendanceCount());

    syncOnline();
    syncPending();

    const onOnline = () => {
      syncOnline();
      void (async () => {
        if (getPendingAttendanceCount() === 0) return;
        setSyncing(true);
        try {
          await flushAttendanceQueue();
        } finally {
          syncPending();
          setSyncing(false);
        }
      })();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", syncOnline);
    window.addEventListener(ATTENDANCE_OFFLINE_EVENT, syncPending);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", syncOnline);
      window.removeEventListener(ATTENDANCE_OFFLINE_EVENT, syncPending);
    };
  }, []);

  if (!offline && pendingCount === 0 && !syncing) return null;

  let message = "أنت غير متصل — التطبيق يعمل محلياً. البيانات محفوظة على هذا الجهاز.";
  if (!offline && syncing) {
    message = "جاري مزامنة تغييرات الحضور…";
  } else if (!offline && pendingCount > 0) {
    message = `${pendingCount} تغيير حضور بانتظار المزامنة`;
  } else if (offline && pendingCount > 0) {
    message = `غير متصل — ${pendingCount} تغيير حضور محفوظ محلياً وسيُزامَن لاحقاً`;
  }

  return (
    <div className="offline-banner" role="status">
      {message}
    </div>
  );
}
