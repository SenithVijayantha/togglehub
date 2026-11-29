import { pgTable, text, timestamp, unique, uuid, varchar } from "drizzle-orm/pg-core";
import { projects } from "./projects";

export const environments = pgTable("environments", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  key: varchar("key", { length: 100 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [
  // two environments belonging to the same project cannot have the same key
  unique("environments_project_id_key_unique").on(table.projectId, table.key),

  // two environments belonging to the same project cannot have the same project id
  unique("environments_project_id_id_unique").on(table.projectId, table.id),
]);

export type Environment = typeof environments.$inferSelect;
export type NewEnvironment = typeof environments.$inferInsert;
