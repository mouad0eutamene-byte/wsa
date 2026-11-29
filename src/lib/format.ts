import { getCompany } from "./platform/company";

export function formatDA(amount: number): string {
  const formatted = new Intl.NumberFormat("ar-DZ", {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${formatted} ${getCompany().currency}`;
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}
