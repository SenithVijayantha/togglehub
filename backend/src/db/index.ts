import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { databaseConfig } from "./config";
import * as schema from "./schema";

const pool = new Pool(databaseConfig);

pool.on("error", (error) => {
  console.error("Idle PostgreSQL connection failed", error.message);
});

export const db = drizzle(pool, { schema });
