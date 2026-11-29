import { supabaseServer } from "@/lib/supabase/server";
import {
  BACKUP_TABLES,
  RESET_TABLES_IN_ORDER,
  RESTORE_DELETE_ORDER,
  RESTORE_INSERT_ORDER,
  type ServerBackupPayload,
} from "@/lib/data/backup-types";

export {
  BACKUP_TABLES,
  RESET_TABLES_IN_ORDER,
  RESTORE_DELETE_ORDER,
  RESTORE_INSERT_ORDER,
  type BackupTableName,
  type FullBackupPayload,
  type ServerBackupPayload,
} from "@/lib/data/backup-types";

export { parseServerBackup } from "@/lib/data/backup-parse";

async function fetchAllRows(table: string): Promise<unknown[]> {
  const db = supabaseServer();
  const pageSize = 1000;
  let from = 0;
  const rows: unknown[] = [];

  while (true) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

export async function buildServerBackup(): Promise<ServerBackupPayload> {
  const tables: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};

  for (const table of BACKUP_TABLES) {
    const rows = await fetchAllRows(table);
    tables[table] = rows;
    counts[table] = rows.length;
  }

  return {
    version: 1,
    kind: "asa-server-backup",
    createdAt: new Date().toISOString(),
    tables,
    counts,
  };
}

/** Delete all rows — PostgREST requires a filter on DELETE. */
async function deleteAllRows(table: string): Promise<number> {
  const db = supabaseServer();
  const { data, error } = await db
    .from(table)
    .delete()
    .gte("created_at", "1970-01-01")
    .select("id");
  if (error) throw new Error(`${table}: ${error.message}`);
  return data?.length ?? 0;
}

export async function resetOperationalData(): Promise<Record<string, number>> {
  const deleted: Record<string, number> = {};
  for (const table of RESET_TABLES_IN_ORDER) {
    deleted[table] = await deleteAllRows(table);
  }
  return deleted;
}

async function insertRows(table: string, rows: unknown[]): Promise<number> {
  if (rows.length === 0) return 0;
  const db = supabaseServer();
  const pageSize = 500;
  let inserted = 0;

  for (let i = 0; i < rows.length; i += pageSize) {
    const batch = rows.slice(i, i + pageSize);
    const { error } = await db.from(table).insert(batch);
    if (error) throw new Error(`${table}: ${error.message}`);
    inserted += batch.length;
  }

  return inserted;
}

export async function restoreServerBackup(
  payload: ServerBackupPayload,
): Promise<{ deleted: Record<string, number>; inserted: Record<string, number> }> {
  const deleted: Record<string, number> = {};
  for (const table of RESTORE_DELETE_ORDER) {
    deleted[table] = await deleteAllRows(table);
  }

  const inserted: Record<string, number> = {};
  for (const table of RESTORE_INSERT_ORDER) {
    inserted[table] = await insertRows(table, payload.tables[table] ?? []);
  }

  return { deleted, inserted };
}
