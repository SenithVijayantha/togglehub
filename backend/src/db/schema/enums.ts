import { pgEnum } from "drizzle-orm/pg-core";

export const evaluationReason = pgEnum("evaluation_reason", [
  "FLAG_ENABLED",
  "FLAG_DISABLED",
  "FLAG_NOT_FOUND",
  "CONFIGURATION_NOT_FOUND",
]);
