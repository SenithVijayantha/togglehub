import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, pgTable, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { environments } from "./environments";
import { featureFlags } from "./feature-flags";
import { projects } from "./projects";

export const flagConfigurations = pgTable("flag_configurations", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  flagId: uuid("flag_id").notNull(),
  environmentId: uuid("environment_id").notNull(),
  enabled: boolean("enabled").notNull().default(false),
  rolloutPercentage: integer("rollout_percentage").notNull().default(100),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [
  check("flag_configurations_rollout_percentage_range", sql`${table.rolloutPercentage} between 0 and 100`),
  unique("flag_configurations_flag_id_environment_id_unique").on(table.flagId, table.environmentId),
  foreignKey({
    name: "flag_configurations_project_flag_fk",
    columns: [table.projectId, table.flagId],
    foreignColumns: [featureFlags.projectId, featureFlags.id],
  }).onDelete("cascade"),
  foreignKey({
    name: "flag_configurations_project_environment_fk",
    columns: [table.projectId, table.environmentId],
    foreignColumns: [environments.projectId, environments.id],
  }).onDelete("cascade"),
  index("flag_configurations_project_id_flag_id_idx").on(table.projectId, table.flagId),
  index("flag_configurations_project_id_environment_id_idx").on(table.projectId, table.environmentId),
]);

export type FlagConfiguration = typeof flagConfigurations.$inferSelect;
export type NewFlagConfiguration = typeof flagConfigurations.$inferInsert;
