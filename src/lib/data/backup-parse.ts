import { BACKUP_TABLES, type ServerBackupPayload } from "@/lib/data/backup-types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function parseServerBackup(raw: unknown): ServerBackupPayload {
  if (!isRecord(raw)) {
    throw new Error("ملف النسخة الاحتياطية غير صالح");
  }

  // Accept nested full backup or bare server backup.
  let server: Record<string, unknown> = raw;
  if (raw.kind === "asa-full-backup") {
    if (!isRecord(raw.server)) {
      throw new Error("النسخة الكاملة تفتقد قسم server");
    }
    server = raw.server;
  }

  if (server.kind !== "asa-server-backup") {
    throw new Error(
      "النسخة يجب أن تكون من نوع asa-full-backup أو asa-server-backup",
    );
  }

  if (!isRecord(server.tables)) {
    throw new Error("قسم الجداول مفقود في النسخة الاحتياطية");
  }

  const tables: Record<string, unknown[]> = {};
  for (const name of BACKUP_TABLES) {
    const rows = server.tables[name];
    if (rows === undefined) {
      tables[name] = [];
      continue;
    }
    if (!Array.isArray(rows)) {
      throw new Error(`جدول ${name} يجب أن يكون مصفوفة`);
    }
    tables[name] = rows;
  }

  return {
    version: 1,
    kind: "asa-server-backup",
    createdAt:
      typeof server.createdAt === "string"
        ? server.createdAt
        : new Date().toISOString(),
    tables,
    counts: Object.fromEntries(
      Object.entries(tables).map(([k, rows]) => [k, rows.length]),
    ),
  };
}
