import { and, asc, eq, exists, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  apiKeys,
  environments,
  evaluationLogs,
  featureFlags,
  flagConfigurations,
  projects,
} from "../../db/schema";
import type { Changes, Details } from "./projects.validation";

/** Drizzle transaction handle shared by queries in a single project or environment operation. */
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Matches a project by both its ID and its owner's ID. */
export const owned = (ownerId: string, id: string) =>
  and(eq(projects.ownerId, ownerId), eq(projects.id, id));

/** Matches an environment by its ID within a specific project. */
export const inProject = (projectId: string, id: string) =>
  and(eq(environments.projectId, projectId), eq(environments.id, id));

/**
 * Lists the owner's projects in ascending creation order, breaking ties by ID.
 * @param ownerId - Id of the Project owner.
 * @param page - One-based page number.
 * @param limit - Maximum number of projects per page.
 */
export function list(ownerId: string, page: number, limit: number) {
  return db
    .select()
    .from(projects)
    .where(eq(projects.ownerId, ownerId))
    .orderBy(asc(projects.createdAt), asc(projects.id))
    .limit(limit)
    .offset((page - 1) * limit);
}

/**
 * Loads the owner's project with its environments sorted by name and then ID.
 * @returns The project with its environments, or `undefined` if the owner and ID do not match a row.
 */
export function details(ownerId: string, id: string) {
  return db.query.projects.findFirst({
    where: owned(ownerId, id),
    with: {
      environments: { orderBy: [asc(environments.name), asc(environments.id)] },
    },
  });
}

/**
 * Acquires a row lock on the owner's project until the transaction ends.
 * @returns An object containing the project ID, or `undefined` if no row matches.
 */
export async function lockProject(
  tx: Transaction,
  ownerId: string,
  id: string,
) {
  const [project] = await tx
    .select({ id: projects.id })
    .from(projects)
    .where(owned(ownerId, id))
    // `FOR UPDATE` tells PostgreSQL to acquire an exclusive row-level lock on the selected record.
    .for("update");
  return project;
}

/**
 * Inserts a project for the given owner using the supplied UUID and stable key.
 * @returns The inserted project, including its database-generated timestamps.
 */
export async function insertProject(
  tx: Transaction,
  ownerId: string,
  id: string,
  key: string,
  input: Details,
) {
  const [project] = await tx
    .insert(projects)
    .values({ ...input, ownerId, id, key })
    .returning();
  return project;
}

/**
 * Applies name or description changes to a project scoped to its owner.
 * @returns The updated project, or `undefined` if no row matches.
 */
export async function editProject(
  ownerId: string,
  id: string,
  changes: Changes,
) {
  const [project] = await db
    .update(projects)
    .set(changes)
    .where(owned(ownerId, id))
    .returning();
  return project;
}

/**
 * Checks whether deleting a project would remove flags, evaluation logs, or environment API keys.
 * Call after locking the project. This query also locks its environments so concurrent API key
 * inserts cannot race the dependency check and deletion.
 */
export async function projectHasDependents(tx: Transaction, projectId: string) {
  // Lock environment rows before checking API keys, whose FK targets the environment.
  await tx
    .select({ id: environments.id })
    .from(environments)
    .where(eq(environments.projectId, projectId))
    .for("update");

  const [row] = await tx
    .select({
      flags: exists(
        tx
          .select()
          .from(featureFlags)
          .where(eq(featureFlags.projectId, projectId)),
      ),
      logs: exists(
        tx
          .select()
          .from(evaluationLogs)
          .where(eq(evaluationLogs.projectId, projectId)),
      ),
      keys: exists(
        tx
          .select()
          .from(apiKeys)
          .innerJoin(environments, eq(apiKeys.environmentId, environments.id))
          .where(eq(environments.projectId, projectId)),
      ),
    })
    .from(projects)
    .where(eq(projects.id, projectId));
  return row.flags || row.logs || row.keys;
}

/**
 * Checks whether flag configurations or API keys reference the environment.
 * For deletion, hold the environment row lock through this check and the delete.
 */
export async function environmentHasDependents(tx: Transaction, id: string) {
  const [row] = await tx
    .select({
      configurations: exists(
        tx
          .select()
          .from(flagConfigurations)
          .where(eq(flagConfigurations.environmentId, id)),
      ),
      keys: exists(
        tx.select().from(apiKeys).where(eq(apiKeys.environmentId, id)),
      ),
    })
    .from(environments)
    .where(eq(environments.id, id));
  return row.configurations || row.keys;
}

/**
 * Creates one configuration in the new environment for each existing flag in its project.
 * The database default initializes each configuration as disabled.
 */
export function initializeConfigurations(
  tx: Transaction,
  projectId: string,
  environmentId: string,
) {
  return tx.execute(sql`
    insert into ${flagConfigurations} (project_id, flag_id, environment_id)
    select ${featureFlags.projectId}, ${featureFlags.id}, ${environmentId}::uuid
    from ${featureFlags} where ${featureFlags.projectId} = ${projectId}
  `);
}

/**
 * Inserts the project's default environments in one statement, using each lowercased name as its key.
 * @returns The inserted environment rows.
 */
export function insertDefaults(
  tx: Transaction,
  projectId: string,
  names: string[],
) {
  return tx
    .insert(environments)
    .values(
      names.map((name) => ({
        projectId,
        name,
        key: name.toLowerCase(),
      })),
    )
    .returning();
}

/** Deletes a project scoped to its owner. Call after checking dependencies in the same transaction. */
export function deleteProject(tx: Transaction, ownerId: string, id: string) {
  return tx.delete(projects).where(owned(ownerId, id));
}

/**
 * Inserts an environment with a key unique within its project.
 * @returns The inserted row, or `undefined` if the project already contains that key.
 */
export async function insertEnvironment(
  tx: Transaction,
  projectId: string,
  key: string,
  input: Details,
) {
  const [environment] = await tx
    .insert(environments)
    .values({ ...input, projectId, key })
    .onConflictDoNothing({ target: [environments.projectId, environments.key] })
    .returning();
  return environment;
}

/**
 * Looks up an environment through its parent project and owner.
 * @returns The environment, or `undefined` if any of the three IDs fail to match.
 */
export async function findEnvironment(
  ownerId: string,
  projectId: string,
  id: string,
) {
  const [row] = await db
    .select({ environment: environments })
    .from(environments)
    .innerJoin(projects, eq(projects.id, environments.projectId))
    .where(and(owned(ownerId, projectId), eq(environments.id, id)));
  return row?.environment;
}

/**
 * Updates an environment's name or description within the specified project.
 * @returns The updated row, or `undefined` if no environment matches both IDs.
 */
export async function editEnvironment(
  tx: Transaction,
  projectId: string,
  id: string,
  changes: Changes,
) {
  const [environment] = await tx
    .update(environments)
    .set(changes)
    .where(inProject(projectId, id))
    .returning();
  return environment;
}

/**
 * Locks the environment in its parent project until the transaction ends.
 * @returns An object containing the environment ID, or `undefined` if no row matches.
 */
export async function lockEnvironment(
  tx: Transaction,
  projectId: string,
  id: string,
) {
  const [row] = await tx
    .select({ id: environments.id })
    .from(environments)
    .where(inProject(projectId, id))
    .for("update");
  return row;
}

/** Deletes an environment scoped to its project after the caller has checked dependencies. */
export function deleteEnvironment(
  tx: Transaction,
  projectId: string,
  id: string,
) {
  return tx.delete(environments).where(inProject(projectId, id));
}
