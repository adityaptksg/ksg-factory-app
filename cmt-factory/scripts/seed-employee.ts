/**
 * Adds the demo EMPLOYEE login to a demo database, without touching anything else.
 * Run with `npm run db:seed-employee`. Backs up and migrates first, like a server start.
 */
import { dailyBackup, prepareDatabase } from "../lib/db-maintenance";
import { backupDir, dbPath } from "../lib/paths";

async function main() {
  dailyBackup(dbPath(), backupDir());
  await prepareDatabase(dbPath());
  const { seedTestEmployee } = await import("../lib/db/seed-employee");
  console.log(await seedTestEmployee());
}

main().then(() => process.exit(0), (err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
