import { db } from "../../db";
import { ManagementError, withProject } from "../projects/projects.service";
import type { Changes } from "../projects/projects.validation";
import type { ConfigurationPatch, FlagInput } from "./flags.validation";
import * as repo from "./flags.repository";

/**
 * Creates a flag and its disabled configuration for every project environment in one transaction.
 * @throws {ManagementError} 404 if the project is inaccessible, or 409 if its flag key is already in use.
 */
export function create(ownerId: string, projectId: string, input: FlagInput) {
  // Environment creation holds the same project lock before initializing its configurations.
  return withProject(ownerId, projectId, async (tx) => {
    const flag = await repo.insertFlag(tx, projectId, input);
    if (!flag)
      throw new ManagementError(409, "Flag key already exists in this project");
    await repo.initializeConfigurations(tx, projectId, flag.id);
    return flag;
  });
}

/**
 * Lists flags and their configurations for an owned project, including an empty list for a project with no flags.
 * @throws {ManagementError} 404 if the project is missing or inaccessible.
 */
export async function list(ownerId: string, projectId: string) {
  const project = await repo.listProjectFlags(ownerId, projectId);
  if (!project) throw new ManagementError(404, "Project not found");
  return project.featureFlags;
}

/**
 * Loads the flag and its environment configurations for the project owner.
 * @throws {ManagementError} 404 if the flag is missing or inaccessible.
 */
export async function get(ownerId: string, flagId: string) {
  const flag = await repo.findFlag(ownerId, flagId);
  if (!flag) throw new ManagementError(404, "Feature flag not found");
  return flag;
}

/**
 * Updates the name, description, or both for a flag in an owned project.
 * @throws {ManagementError} 404 if the flag is missing or inaccessible.
 */
export async function update(
  ownerId: string,
  flagId: string,
  changes: Changes,
) {
  const flag = await repo.updateFlag(ownerId, flagId, changes);
  if (!flag) throw new ManagementError(404, "Feature flag not found");
  return flag;
}

/**
 * Deletes the flag and its configurations. Historical evaluations retain their snapshots.
 * @throws {ManagementError} 404 if the flag is missing or inaccessible.
 */
export function remove(ownerId: string, flagId: string) {
  return db.transaction(async (tx) => {
    // Serialize deletion with environment creation before cascading to configurations.
    const project = await repo.lockFlagProject(tx, ownerId, flagId);
    if (!project || !(await repo.deleteFlag(tx, project.id, flagId))) {
      throw new ManagementError(404, "Feature flag not found");
    }
  });
}

/**
 * Sets one environment's flag state. Repeating the same state preserves the update timestamp.
 * @throws {ManagementError} 404 if the owner, flag, and environment do not identify a configuration.
 */
export async function updateConfiguration(
  ownerId: string,
  flagId: string,
  environmentId: string,
  changes: ConfigurationPatch,
) {
  const configuration = await repo.updateConfiguration(
    ownerId,
    flagId,
    environmentId,
    changes,
  );
  if (!configuration)
    throw new ManagementError(404, "Flag configuration not found");
  return configuration;
}
