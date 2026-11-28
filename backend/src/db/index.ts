import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { logger } from "../logger";
import { databaseConfig } from "./config";
import * as schema from "./schema";

const pool = new Pool(databaseConfig);

pool.on("error", (error) => {
  logger.error({ err: error }, "Idle PostgreSQL connection failed");
});

export const db = drizzle(pool, { schema });
