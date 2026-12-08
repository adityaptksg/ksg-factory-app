import "server-only";
import fs from "node:fs";
import path from "node:path";

export const BACKUP_DIR = path.join(process.cwd(), "backups");
const NAME = /^cmt-backup-\d{4}-\d{2}-\d{2}\.db$/;

export type BackupFile = { name: string; fullPath: string; size: number; modifiedAt: Date };

/** Most recent backup by file-name date (names sort chronologically), or null if none exist. */
export function latestBackup(): BackupFile | null {
  if (!fs.existsSync(BACKUP_DIR)) return null;
  const name = fs.readdirSync(BACKUP_DIR).filter((f) => NAME.test(f)).sort().at(-1);
  if (!name) return null;
  const fullPath = path.join(BACKUP_DIR, name);
  const stat = fs.statSync(fullPath);
  return { name, fullPath, size: stat.size, modifiedAt: stat.mtime };
}
