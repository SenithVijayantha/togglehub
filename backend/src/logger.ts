import pino from "pino";
import { env } from "./config/env";

export const logger = pino({
  name: "togglehub",
  level: env.LOG_LEVEL,
  transport: env.NODE_ENV === "development"
    ? {
        target: "pino-pretty",
        options: {
          translateTime: "SYS:HH:MM:ss.l",
          ignore: "pid,hostname",
        },
      }
    : undefined,
});
