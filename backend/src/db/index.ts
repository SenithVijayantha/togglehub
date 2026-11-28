import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../config/env";
import { logger } from "../logger";
import * as schema from "./schema";

const pool = new Pool({ connectionString: env.DATABASE_URL });

pool.on("error", (error) => {
  logger.error({ err: error }, "Idle PostgreSQL connection failed");
});

export const db = drizzle(pool, { schema });
