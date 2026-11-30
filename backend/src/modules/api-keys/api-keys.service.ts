import { ManagementError, withProject } from "../projects/projects.service";
import { lockEnvironment } from "../projects/projects.repository";
import { generateApiKey } from "./api-keys.crypto";
import * as repo from "./api-keys.repository";

/**
 * Issues a key for an environment in the owner's project.
 * @returns The stored metadata and the plaintext key for one-time disclosure.
 */
export function create(
  ownerId: string,
  projectId: string,
  environmentId: string,
  name: string,
) {
  return withProject(ownerId, projectId, async (tx) => {
    // Keep the environment locked through insertion so it cannot be deleted between steps.
    if (!(await lockEnvironment(tx, projectId, environmentId)))
      throw new ManagementError(404, "Environment not found");
    const { key, keyHash, keyPrefix } = generateApiKey();
    const apiKey = await repo.insert(
      tx,
      environmentId,
      name,
      keyHash,
      keyPrefix,
    );
    return { apiKey, key };
  });
}

/**
 * Lists key metadata for the environment, including revoked and expired keys.
 * @returns An empty array when the requested page has no keys.
 * @throws ManagementError with status 404 if the owner's project lacks this environment.
 */
export async function list(
  ownerId: string,
  projectId: string,
  environmentId: string,
  page: number,
  limit: number,
) {
  const rows = await repo.list(ownerId, projectId, environmentId, page, limit);
  if (!rows.length) throw new ManagementError(404, "Environment not found");
  return rows.flatMap(({ apiKey }) => (apiKey ? [apiKey] : []));
}

/**
 * Revokes a key in any project belonging to the owner. Repeated revocation succeeds.
 * @throws ManagementError with status 404 if the owner has no key with this ID.
 */
export async function revoke(ownerId: string, id: string) {
  if (!(await repo.revoke(ownerId, id)))
    throw new ManagementError(404, "API key not found");
}
