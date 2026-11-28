import "dotenv/config";
import pino from "pino";

export const logger = pino({
  name: "togglehub",
  level: process.env.LOG_LEVEL ?? "info",
});
