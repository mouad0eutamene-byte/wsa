"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { defaultCompany, setCompany as setActiveCompany } from "@/lib/platform/company";
import type { PlatformCompany } from "@/lib/platform/types";

type CompanyContextValue = {
  company: PlatformCompany;
  ready: boolean;
  refresh: () => Promise<void>;
};

const CompanyContext = createContext<CompanyContextValue>({
  company: defaultCompany(),
  ready: false,
  refresh: async () => {},
});

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [company, setCompany] = useState<PlatformCompany>(defaultCompany);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/platform-settings");
      const json = await res.json();
      if (res.ok && json.company) {
        const next = json.company as PlatformCompany;
        setCompany(next);
        setActiveCompany(next);
      }
    } catch {
      /* keep defaults */
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <CompanyContext.Provider value={{ company, ready, refresh }}>
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany() {
  return useContext(CompanyContext);
}
