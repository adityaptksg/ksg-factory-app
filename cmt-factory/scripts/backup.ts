/**
 * Daily SQLite backup. Run with `npm run db:backup` (Start-Factory-App.bat runs it on every start).
 *
 * VACUUM INTO writes a consistent, compacted copy and is safe while the app is running.
 * Running it twice on the same day replaces that day's file. Backups older than 30 days are deleted.
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

for (const file of [".env.local", ".env"]) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

const DB_PATH = path.resolve(process.env.DATABASE_URL || "./data/cmt.db");
const BACKUP_DIR = path.resolve("backups");
const KEEP_DAYS = 30;
const NAME = /^cmt-backup-(\d{4}-\d{2}-\d{2})\.db$/;

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function main() {
  if (!fs.existsSync(DB_PATH)) {
    console.error(`Backup skipped: database not found at ${DB_PATH}. Run "npm run db:reset-prod" first.`);
    process.exit(1);
  }
  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  const target = path.join(BACKUP_DIR, `cmt-backup-${today()}.db`);
  const tmp = `${target}.tmp`;
  fs.rmSync(tmp, { force: true }); // VACUUM INTO refuses to overwrite an existing file

  const db = new Database(DB_PATH, { fileMustExist: true });
  try {
    db.pragma("busy_timeout = 5000");
    db.prepare("VACUUM INTO ?").run(tmp);
  } finally {
    db.close();
  }
  fs.renameSync(tmp, target);
  const sizeKb = (fs.statSync(target).size / 1024).toFixed(1);
  console.log(`Backup written: ${target} (${sizeKb} KB)`);

  // Retention: delete backups whose file-name date is more than KEEP_DAYS days old.
  const cutoff = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
  for (const file of fs.readdirSync(BACKUP_DIR)) {
    const m = NAME.exec(file);
    if (!m) continue;
    const date = new Date(`${m[1]}T00:00:00`).getTime();
    if (date < cutoff) {
      fs.rmSync(path.join(BACKUP_DIR, file));
      console.log(`Deleted old backup: ${file}`);
    }
  }
}

try {
  main();
} catch (err) {
  console.error("Backup failed:", err);
  process.exit(1);
}
