import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  environments,
  featureFlags,
  flagConfigurations,
  projects,
} from "../../db/schema";
import { owned, type Transaction } from "../projects/projects.repository";
import type { Changes } from "../projects/projects.validation";
import type { ConfigurationPatch, FlagInput } from "./flags.validation";

function ownedProjects(ownerId: string) {
  return db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.ownerId, ownerId));
}

const configurations = { orderBy: [asc(flagConfigurations.environmentId)] };

/**
 * Loads the owner's project with flags ordered by key and configurations ordered by environment ID.
 * @returns The project with an empty flag list if it has no flags, or `undefined` if it is inaccessible.
 */
export function listProjectFlags(ownerId: string, projectId: string) {
  return db.query.projects.findFirst({
    where: owned(ownerId, projectId),
    columns: { id: true },
    with: {
      featureFlags: {
        orderBy: [asc(featureFlags.key)],
        with: { configurations },
      },
    },
  });
}

/**
 * Finds a flag and its configurations within the owner's projects.
 * @returns The flag, or `undefined` if the owner and flag ID do not match a row.
 */
export function findFlag(ownerId: string, flagId: string) {
  return db.query.featureFlags.findFirst({
    where: and(
      eq(featureFlags.id, flagId),
      inArray(featureFlags.projectId, ownedProjects(ownerId)),
    ),
    with: { configurations },
  });
}

/**
 * Inserts a flag within the caller's transaction.
 * @returns The inserted row, or `undefined` if the key already exists in this project.
 */
export async function insertFlag(
  tx: Transaction,
  projectId: string,
  input: FlagInput,
) {
  const [flag] = await tx
    .insert(featureFlags)
    .values({ ...input, projectId })
    .onConflictDoNothing({ target: [featureFlags.projectId, featureFlags.key] })
    .returning();
  return flag;
}

/**
 * Inserts one configuration for each current project environment in a single statement.
 * The database default disables each configuration. The caller holds the project lock.
 */
export function initializeConfigurations(
  tx: Transaction,
  projectId: string,
  flagId: string,
) {
  return tx.execute(sql`
    insert into ${flagConfigurations} (project_id, flag_id, environment_id)
    select ${environments.projectId}, ${flagId}::uuid, ${environments.id}
    from ${environments} where ${environments.projectId} = ${projectId}
  `);
}

/**
 * Updates the metadata of a flag in an owned project.
 * @returns The updated row, or `undefined` if the flag is missing or inaccessible.
 */
export async function updateFlag(
  ownerId: string,
  flagId: string,
  changes: Changes,
) {
  const [flag] = await db
    .update(featureFlags)
    .set(changes)
    .where(
      and(
        eq(featureFlags.id, flagId),
        inArray(featureFlags.projectId, ownedProjects(ownerId)),
      ),
    )
    .returning();
  return flag;
}

/**
 * Locks the owning project row until the transaction ends.
 * @returns The project ID in a row object, or `undefined` if the flag is missing or inaccessible.
 */
export async function lockFlagProject(
  tx: Transaction,
  ownerId: string,
  flagId: string,
) {
  const [project] = await tx
    .select({ id: projects.id })
    .from(projects)
    .innerJoin(featureFlags, eq(featureFlags.projectId, projects.id))
    .where(and(eq(projects.ownerId, ownerId), eq(featureFlags.id, flagId)))
    .for("update", { of: projects });
  return project;
}

/**
 * Deletes a flag scoped to the supplied project within the caller's transaction.
 * @returns The deleted ID in a row object, or `undefined` if the flag no longer matches.
 */
export async function deleteFlag(
  tx: Transaction,
  projectId: string,
  flagId: string,
) {
  const [flag] = await tx
    .delete(featureFlags)
    .where(
      and(eq(featureFlags.projectId, projectId), eq(featureFlags.id, flagId)),
    )
    .returning({ id: featureFlags.id });
  return flag;
}

/**
 * Sets the state for one flag and environment within an owned project.
 * @returns The configuration with its original timestamp for a repeated state, or `undefined` if no row matches.
 */
export async function updateConfiguration(
  ownerId: string,
  flagId: string,
  environmentId: string,
  changes: ConfigurationPatch,
) {
  // Both composite FKs bind the flag and environment to the configuration's project.
  const [configuration] = await db
    .update(flagConfigurations)
    .set({
      ...changes,
      updatedAt: sql`case when ${and(
        changes.enabled === undefined
          ? undefined
          : eq(flagConfigurations.enabled, changes.enabled),
        changes.rolloutPercentage === undefined
          ? undefined
          : eq(flagConfigurations.rolloutPercentage, changes.rolloutPercentage),
      )}
      then ${flagConfigurations.updatedAt} else clock_timestamp() end`,
    })
    .where(
      and(
        eq(flagConfigurations.flagId, flagId),
        eq(flagConfigurations.environmentId, environmentId),
        inArray(flagConfigurations.projectId, ownedProjects(ownerId)),
      ),
    )
    .returning();
  return configuration;
}
