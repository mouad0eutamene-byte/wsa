import * as XLSX from "xlsx";
import { MODEL_LABELS, STAGE_LABELS } from "./constants";
import { formatDate } from "./format";
import { getCompany } from "./platform/company";
import { paidAmount, remainingAmount, type ClientOrder } from "./types";

export function exportOrdersToExcel(orders: ClientOrder[]): void {
  const rows = orders.map((o) => ({
    الزبون: o.clientName,
    النموذج: MODEL_LABELS[o.model],
    المجموع: o.total,
    المدفوع: paidAmount(o),
    المتبقي: remainingAmount(o),
    "تاريخ الطلب": formatDate(o.orderDate),
    "تاريخ الإنهاء": formatDate(o.finishDate),
    العنوان: o.address,
    الهاتف: o.phone,
    المرحلة: STAGE_LABELS[o.stage],
    الفاتورة: o.invoiceNumber,
  }));

  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet["!cols"] = [
    { wch: 22 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 12 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
  ];

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "الزبائن");
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    book,
    `${getCompany().shortName.replace(/\s+/g, "_")}_Clients_${stamp}.xlsx`,
  );
}
