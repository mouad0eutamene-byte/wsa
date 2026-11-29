import type { KitchenLayout } from "./cabinet/types";
import type { DebitageSheet } from "./debitage";
import type { KitchenParams } from "./kitchen";

export type ProjectModel =
  | "cuisine"
  | "placard"
  | "fenetre"
  | "fenetre_porte"
  | "autre";

export type WorkStage =
  | "commande"
  | "mesure"
  | "fabrication"
  | "finition"
  | "installation"
  | "termine";

export interface Payment {
  id: string;
  amount: number;
  date: string;
  note: string;
}

export interface ClientOrder {
  id: string;
  clientName: string;
  phone: string;
  address: string;
  model: ProjectModel;
  modelNote?: string;
  total: number;
  orderDate: string;
  finishDate: string;
  stage: WorkStage;
  stageNote: string;
  payments: Payment[];
  invoiceNumber: string;
  createdAt: string;
  updatedAt: string;
  /** Design params (room / system). */
  kitchenConfig?: KitchenParams;
  /** Canonical cabinet layout (templates + pose). */
  kitchenLayout?: KitchenLayout;
  /** Optional legacy 3D preview URL (unused without worker). */
  kitchenPreviewUrl?: string;
  kitchenJobId?: string;
  kitchenDebitageUrl?: string;
  /** Fiche de débit (client-side rules). */
  kitchenDebitage?: DebitageSheet;
  kitchenGuideUrl?: string;
  kitchenRenderUrl?: string;
  linkedQuoteIds?: string[];
}

export interface AppData {
  orders: ClientOrder[];
  nextInvoiceSeq: number;
}

export function paidAmount(order: ClientOrder): number {
  return order.payments.reduce((sum, p) => sum + p.amount, 0);
}

export function remainingAmount(order: ClientOrder): number {
  return Math.max(0, order.total - paidAmount(order));
}
