import { defineConfig } from "drizzle-kit";
import { dbPath } from "./lib/paths";

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: { url: dbPath() },
  verbose: true,
  strict: true,
});
