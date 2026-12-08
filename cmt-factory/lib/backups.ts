import "server-only";
import fs from "node:fs";
import path from "node:path";
import { backupDir } from "./paths";

/** BACKUP_DIR (e.g. /data/backups on Railway), else ./backups. See lib/paths.ts. */
export const BACKUP_DIR = backupDir();
const NAME = /^cmt-(\d{4}-\d{2}-\d{2})\.db$/;

export type BackupFile = {
  name: string;
  /** File name offered to the browser, e.g. cmt-backup-2026-12-08.db */
  downloadName: string;
  fullPath: string;
  size: number;
  modifiedAt: Date;
};

/** Most recent backup (today's when it exists) by file-name date, or null if none exist. */
export function latestBackup(): BackupFile | null {
  if (!fs.existsSync(BACKUP_DIR)) return null;
  const name = fs.readdirSync(BACKUP_DIR).filter((f) => NAME.test(f)).sort().at(-1);
  if (!name) return null;
  const fullPath = path.join(BACKUP_DIR, name);
  const stat = fs.statSync(fullPath);
  const date = NAME.exec(name)![1];
  return { name, downloadName: `cmt-backup-${date}.db`, fullPath, size: stat.size, modifiedAt: stat.mtime };
}
