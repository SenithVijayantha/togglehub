import { and, asc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db";
import { apiKeys, environments, projects } from "../../db/schema";
import { owned, type Transaction } from "../projects/projects.repository";

/** Fields exposed by the management API. The prefix identifies the key for display. */
const metadata = {
  id: apiKeys.id,
  name: apiKeys.name,
  environmentId: apiKeys.environmentId,
  keyPrefix: apiKeys.keyPrefix,
  createdAt: apiKeys.createdAt,
  revokedAt: apiKeys.revokedAt,
  expiresAt: apiKeys.expiresAt,
};

/** Stores the key hash and display prefix in the caller's transaction and returns the metadata. */
export async function insert(
  tx: Transaction,
  environmentId: string,
  name: string,
  keyHash: string,
  keyPrefix: string,
) {
  const [row] = await tx
    .insert(apiKeys)
    .values({ environmentId, name, keyHash, keyPrefix })
    .returning(metadata);
  return row;
}

/**
 * Pages through an owned environment's keys by creation time, using ID to break ties.
 * Returns zero rows if the environment is outside the requested scope or does not exist.
 */
export function list(
  ownerId: string,
  projectId: string,
  environmentId: string,
  page: number,
  limit: number,
) {
  const keyPage = db
    .select(metadata)
    .from(apiKeys)
    .where(eq(apiKeys.environmentId, environments.id))
    .orderBy(asc(apiKeys.createdAt), asc(apiKeys.id))
    .limit(limit)
    .offset((page - 1) * limit)
    .as("key_page");
  const {
    id,
    name,
    environmentId: scopeId,
    keyPrefix,
    createdAt,
    revokedAt,
    expiresAt,
  } = keyPage;
  return db
    .select({
      apiKey: {
        id,
        name,
        environmentId: scopeId,
        keyPrefix,
        createdAt,
        revokedAt,
        expiresAt,
      },
    })
    .from(environments)
    .innerJoin(projects, eq(projects.id, environments.projectId))
    // Preserve the environment row with a null apiKey when its requested page is empty.
    .leftJoinLateral(keyPage, sql`true`)
    .where(and(owned(ownerId, projectId), eq(environments.id, environmentId)))
    .orderBy(asc(keyPage.createdAt), asc(keyPage.id));
}

/** Returns the revoked key's ID as a row, or undefined if the owner has no matching key. */
export async function revoke(ownerId: string, id: string) {
  const ownedEnvironments = db
    .select({ id: environments.id })
    .from(environments)
    .innerJoin(projects, eq(projects.id, environments.projectId))
    .where(eq(projects.ownerId, ownerId));
  const [row] = await db
    .update(apiKeys)
    // Preserve both timestamps on retries so they reflect the first revocation.
    .set({
      revokedAt: sql`coalesce(${apiKeys.revokedAt}, now())`,
      updatedAt: sql`case when ${apiKeys.revokedAt} is null then now() else ${apiKeys.updatedAt} end`,
    })
    .where(
      and(
        eq(apiKeys.id, id),
        inArray(apiKeys.environmentId, ownedEnvironments),
      ),
    )
    .returning({ id: apiKeys.id });
  return row;
}

/** Resolves a hash to its key, environment, and project IDs, or undefined for an unknown, revoked, or expired key. */
export async function findActive(keyHash: string) {
  const [context] = await db
    .select({
      apiKeyId: apiKeys.id,
      environmentId: environments.id,
      projectId: environments.projectId,
    })
    .from(apiKeys)
    .innerJoin(environments, eq(environments.id, apiKeys.environmentId))
    .where(
      and(
        eq(apiKeys.keyHash, keyHash),
        isNull(apiKeys.revokedAt),
        or(isNull(apiKeys.expiresAt), gt(apiKeys.expiresAt, sql`now()`)),
      ),
    );
  return context;
}
