import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const pool = new Pool({
  host: process.env.POSTGRES_HOST ?? "127.0.0.1",
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  database: process.env.POSTGRES_DB ?? "togglehub",
  user: process.env.POSTGRES_USER ?? "togglehub",
  password: process.env.POSTGRES_PASSWORD ?? "togglehub_dev",
});

pool.on("error", (error) => {
  console.error("Idle PostgreSQL connection failed", error.message);
});

export const db = drizzle(pool);
