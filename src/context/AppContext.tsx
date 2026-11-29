"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { loadData, saveData } from "@/lib/storage";
import { createSeedData } from "@/lib/seed";
import { todayISO, uid } from "@/lib/format";
import type {
  AppData,
  ClientOrder,
  Payment,
  ProjectModel,
  WorkStage,
} from "@/lib/types";

export type OrderInput = {
  clientName: string;
  phone: string;
  address: string;
  model: ProjectModel;
  modelNote?: string;
  total: number;
  orderDate: string;
  finishDate: string;
  stage: WorkStage;
  stageNote?: string;
  initialPayment?: number;
};

type AppContextValue = {
  ready: boolean;
  orders: ClientOrder[];
  addOrder: (input: OrderInput) => ClientOrder;
  updateOrder: (id: string, patch: Partial<ClientOrder>) => void;
  deleteOrder: (id: string) => void;
  setStage: (id: string, stage: WorkStage, note?: string) => void;
  addPayment: (orderId: string, amount: number, note?: string, date?: string) => void;
  removePayment: (orderId: string, paymentId: string) => void;
  resetDemo: () => void;
  /** Wipe all client orders (empty app — not demo seed). */
  clearAllOrders: () => void;
  /** Snapshot of local order storage for backup download. */
  getOrdersBackup: () => AppData;
  /** Replace local client orders from a backup restore. */
  restoreOrdersBackup: (backup: AppData) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

function subscribeNoop() {
  return () => {};
}

export function AppProvider({ children }: { children: ReactNode }) {
  // false on server + during hydration, true after mount — keeps first paint matched.
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [data, setData] = useState<AppData>(() => createSeedData());
  const [storeReady, setStoreReady] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    setData(loadData());
    setStoreReady(true);
  }, [hydrated]);

  const persist = useCallback((next: AppData) => {
    setData(next);
    saveData(next);
  }, []);

  const addOrder = useCallback(
    (input: OrderInput) => {
      const current = data;
      const now = new Date().toISOString();
      const payments: Payment[] =
        input.initialPayment && input.initialPayment > 0
          ? [
              {
                id: uid("pay"),
                amount: input.initialPayment,
                date: input.orderDate || todayISO(),
                note: "دفعة أولى",
              },
            ]
          : [];

      const order: ClientOrder = {
        id: uid("ord"),
        clientName: input.clientName.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        model: input.model,
        modelNote: input.modelNote?.trim(),
        total: input.total,
        orderDate: input.orderDate || todayISO(),
        finishDate: input.finishDate,
        stage: input.stage,
        stageNote: input.stageNote?.trim() ?? "",
        payments,
        invoiceNumber: `WSA-${String(current.nextInvoiceSeq).padStart(4, "0")}`,
        createdAt: now,
        updatedAt: now,
      };

      persist({
        orders: [order, ...current.orders],
        nextInvoiceSeq: current.nextInvoiceSeq + 1,
      });
      return order;
    },
    [data, persist],
  );

  const updateOrder = useCallback(
    (id: string, patch: Partial<ClientOrder>) => {
      persist({
        ...data,
        orders: data.orders.map((o) =>
          o.id === id ? { ...o, ...patch, updatedAt: new Date().toISOString() } : o,
        ),
      });
    },
    [data, persist],
  );

  const deleteOrder = useCallback(
    (id: string) => {
      persist({ ...data, orders: data.orders.filter((o) => o.id !== id) });
    },
    [data, persist],
  );

  const setStage = useCallback(
    (id: string, stage: WorkStage, note?: string) => {
      persist({
        ...data,
        orders: data.orders.map((o) => {
          if (o.id !== id) return o;
          const finishDate =
            stage === "termine" && !o.finishDate ? todayISO() : o.finishDate;
          return {
            ...o,
            stage,
            stageNote: note ?? o.stageNote,
            finishDate,
            updatedAt: new Date().toISOString(),
          };
        }),
      });
    },
    [data, persist],
  );

  const addPayment = useCallback(
    (orderId: string, amount: number, note = "", date?: string) => {
      if (amount <= 0) return;
      const payment: Payment = {
        id: uid("pay"),
        amount,
        date: date || todayISO(),
        note: note.trim() || "دفعة",
      };
      persist({
        ...data,
        orders: data.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                payments: [...o.payments, payment],
                updatedAt: new Date().toISOString(),
              }
            : o,
        ),
      });
    },
    [data, persist],
  );

  const removePayment = useCallback(
    (orderId: string, paymentId: string) => {
      persist({
        ...data,
        orders: data.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                payments: o.payments.filter((p) => p.id !== paymentId),
                updatedAt: new Date().toISOString(),
              }
            : o,
        ),
      });
    },
    [data, persist],
  );

  const resetDemo = useCallback(() => {
    persist(createSeedData());
  }, [persist]);

  const clearAllOrders = useCallback(() => {
    persist({ orders: [], nextInvoiceSeq: 1 });
  }, [persist]);

  const getOrdersBackup = useCallback(() => data, [data]);

  const restoreOrdersBackup = useCallback(
    (backup: AppData) => {
      const orders = Array.isArray(backup?.orders) ? backup.orders : [];
      const nextInvoiceSeq =
        typeof backup?.nextInvoiceSeq === "number" && backup.nextInvoiceSeq > 0
          ? backup.nextInvoiceSeq
          : 1;
      persist({ orders, nextInvoiceSeq });
    },
    [persist],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      // Keep SSR and the first client paint identical (loading), then reveal
      // localStorage data after mount to avoid hydration mismatches.
      ready: hydrated && storeReady,
      orders: data.orders,
      addOrder,
      updateOrder,
      deleteOrder,
      setStage,
      addPayment,
      removePayment,
      resetDemo,
      clearAllOrders,
      getOrdersBackup,
      restoreOrdersBackup,
    }),
    [
      data.orders,
      hydrated,
      storeReady,
      addOrder,
      updateOrder,
      deleteOrder,
      setStage,
      addPayment,
      removePayment,
      resetDemo,
      clearAllOrders,
      getOrdersBackup,
      restoreOrdersBackup,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
