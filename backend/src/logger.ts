import pino from "pino";
import { env } from "./config/env";

export const logger = pino({
  name: "togglehub",
  level: env.LOG_LEVEL,
});
