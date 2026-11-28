import { relations } from "drizzle-orm";
import { users } from "./users";
import { projects } from "./projects";
import { environments } from "./environments";
import { featureFlags } from "./feature-flags";
import { flagConfigurations } from "./flag-configurations";
import { apiKeys } from "./api-keys";
import { evaluationLogs } from "./evaluation-logs";
import { refreshSessions } from "./refresh-sessions";

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  refreshSessions: many(refreshSessions),
}));

export const refreshSessionsRelations = relations(refreshSessions, ({ one }) => ({
  user: one(users, {
    fields: [refreshSessions.userId],
    references: [users.id],
  }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(users, {
    fields: [projects.ownerId],
    references: [users.id],
  }),
  environments: many(environments),
  featureFlags: many(featureFlags),
  flagConfigurations: many(flagConfigurations),
  evaluationLogs: many(evaluationLogs),
}));

export const environmentsRelations = relations(environments, ({ one, many }) => ({
  project: one(projects, {
    fields: [environments.projectId],
    references: [projects.id],
  }),
  flagConfigurations: many(flagConfigurations),
  apiKeys: many(apiKeys),
}));

export const featureFlagsRelations = relations(featureFlags, ({ one, many }) => ({
  project: one(projects, {
    fields: [featureFlags.projectId],
    references: [projects.id],
  }),
  configurations: many(flagConfigurations),
}));

export const flagConfigurationsRelations = relations(flagConfigurations, ({ one, many }) => ({
  project: one(projects, {
    fields: [flagConfigurations.projectId],
    references: [projects.id],
  }),
  flag: one(featureFlags, {
    fields: [flagConfigurations.projectId, flagConfigurations.flagId],
    references: [featureFlags.projectId, featureFlags.id],
  }),
  environment: one(environments, {
    fields: [flagConfigurations.projectId, flagConfigurations.environmentId],
    references: [environments.projectId, environments.id],
  }),
  evaluationLogs: many(evaluationLogs),
}));

export const apiKeysRelations = relations(apiKeys, ({ one, many }) => ({
  environment: one(environments, {
    fields: [apiKeys.environmentId],
    references: [environments.id],
  }),
  evaluationLogs: many(evaluationLogs),
}));

export const evaluationLogsRelations = relations(evaluationLogs, ({ one }) => ({
  project: one(projects, {
    fields: [evaluationLogs.projectId],
    references: [projects.id],
  }),
  configuration: one(flagConfigurations, {
    fields: [evaluationLogs.configurationId],
    references: [flagConfigurations.id],
  }),
  apiKey: one(apiKeys, {
    fields: [evaluationLogs.apiKeyId],
    references: [apiKeys.id],
  }),
}));
