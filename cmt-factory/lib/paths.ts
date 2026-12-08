/**
 * Where the SQLite database and its backups live. Read from the environment so the same
 * code runs on the factory laptop and on Railway:
 *
 *   Laptop (nothing set)        ./data/cmt.db        backups in ./backups
 *   Railway (volume at /data)   /data/factory.db     backups in /data/backups
 *
 * DATABASE_PATH and BACKUP_DIR always win. DATABASE_URL is still read for older .env files.
 * When neither is set but Railway has mounted a volume, the volume is used automatically,
 * so data never lands on Railway's temporary disk (wiped on every deploy).
 *
 * Functions, not constants: scripts load their .env files after their imports run.
 * No "server-only" import: scripts, drizzle.config.ts and instrumentation use this too.
 */
import path from "node:path";

const env = (name: string) => process.env[name]?.trim() || undefined;

/** Railway sets this when a volume is attached to the service, e.g. "/data". */
const volumeRoot = () => env("RAILWAY_VOLUME_MOUNT_PATH");

export function dbPath(): string {
  const configured = env("DATABASE_PATH") ?? env("DATABASE_URL");
  if (configured) return path.resolve(configured);
  const volume = volumeRoot();
  return volume ? path.join(volume, "factory.db") : path.resolve("data", "cmt.db");
}

export function backupDir(): string {
  const configured = env("BACKUP_DIR");
  if (configured) return path.resolve(configured);
  const volume = volumeRoot();
  return volume ? path.join(volume, "backups") : path.resolve("backups");
}
