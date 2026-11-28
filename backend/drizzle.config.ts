import { defineConfig } from "drizzle-kit";
import { databaseConfig } from "./src/db/config";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: databaseConfig,
});
