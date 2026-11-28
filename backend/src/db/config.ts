import "dotenv/config";

export const databaseConfig = {
  host: process.env.POSTGRES_HOST ?? "127.0.0.1",
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  database: process.env.POSTGRES_DB ?? "togglehub",
  user: process.env.POSTGRES_USER ?? "togglehub",
  password: process.env.POSTGRES_PASSWORD ?? "togglehub_dev",
  ssl: false,
};
