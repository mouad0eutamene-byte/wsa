/** Tables included in full backup downloads. */
export const BACKUP_TABLES = [
  "workers",
  "worker_attendance",
  "worker_payments",
  "worker_advances",
  "salary_adjustments",
  "salary_periods",
  "worker_project_assignments",
  "quotes",
  "quote_lines",
  "glass_categories",
  "opening_models",
  "kitchen_pricing",
  "devis_price_settings",
  "platform_settings",
] as const;

/** Operational tables wiped on reset (catalog + platform settings kept). */
export const RESET_TABLES_IN_ORDER = [
  "quote_lines",
  "quotes",
  "worker_attendance",
  "salary_adjustments",
  "worker_advances",
  "worker_payments",
  "salary_periods",
  "worker_project_assignments",
  "workers",
] as const;

/** Wipe order for full restore (children before parents). */
export const RESTORE_DELETE_ORDER = [
  "quote_lines",
  "quotes",
  "worker_attendance",
  "salary_adjustments",
  "worker_advances",
  "worker_payments",
  "salary_periods",
  "worker_project_assignments",
  "workers",
  "glass_categories",
  "kitchen_pricing",
  "opening_models",
  "devis_price_settings",
  "platform_settings",
] as const;

/** Insert order for full restore (parents before children). */
export const RESTORE_INSERT_ORDER = [
  "platform_settings",
  "devis_price_settings",
  "opening_models",
  "kitchen_pricing",
  "glass_categories",
  "workers",
  "salary_periods",
  "worker_project_assignments",
  "worker_attendance",
  "worker_payments",
  "worker_advances",
  "salary_adjustments",
  "quotes",
  "quote_lines",
] as const;

export type BackupTableName = (typeof BACKUP_TABLES)[number];

export type ServerBackupPayload = {
  version: 1;
  kind: "asa-server-backup";
  createdAt: string;
  tables: Record<string, unknown[]>;
  counts: Record<string, number>;
};

export type FullBackupPayload = {
  version: 1;
  kind: "asa-full-backup";
  createdAt: string;
  clients: unknown;
  server: ServerBackupPayload;
};
