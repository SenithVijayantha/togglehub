import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { apiKeys } from "./api-keys";
import { evaluationReason } from "./enums";
import { flagConfigurations } from "./flag-configurations";
import { projects } from "./projects";

export const evaluationLogs = pgTable(
  "evaluation_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    configurationId: uuid("configuration_id").references(
      () => flagConfigurations.id,
      { onDelete: "set null" },
    ),
    apiKeyId: uuid("api_key_id").references(() => apiKeys.id, {
      onDelete: "set null",
    }),
    flagKey: varchar("flag_key", { length: 100 }).notNull(),
    environmentKey: varchar("environment_key", { length: 100 }).notNull(),
    userId: text("user_id"),
    enabled: boolean("enabled").notNull(),
    reason: evaluationReason("reason").notNull(),
    rolloutPercentage: integer("rollout_percentage"),
    evaluatedAt: timestamp("evaluated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("evaluation_logs_project_id_evaluated_at_idx").on(
      table.projectId,
      table.evaluatedAt,
    ),
    index("evaluation_logs_project_flag_environment_evaluated_at_idx").on(
      table.projectId,
      table.flagKey,
      table.environmentKey,
      table.evaluatedAt,
    ),
    index("evaluation_logs_configuration_id_idx").on(table.configurationId),
    index("evaluation_logs_api_key_id_idx").on(table.apiKeyId),
  ],
);

export type EvaluationLog = typeof evaluationLogs.$inferSelect;
export type NewEvaluationLog = typeof evaluationLogs.$inferInsert;
