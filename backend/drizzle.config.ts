import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { databaseUrlSchema } from "./src/config/database-url";

const databaseUrl = databaseUrlSchema.optional().safeParse(process.env.DATABASE_URL);
if (!databaseUrl.success) {
  throw new Error("DATABASE_URL must be a PostgreSQL connection URL (postgres:// or postgresql://)");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  ...(databaseUrl.data === undefined ? {} : { dbCredentials: { url: databaseUrl.data } }),
});
