import { randomUUID } from "node:crypto";
import { db } from "../../db";
import * as repo from "./projects.repository";
import type { Details, Changes } from "./projects.validation";

/**
 * Carries the HTTP status and client-facing message for a project or environment error.
 */
export class ManagementError extends Error {
  constructor(
    readonly status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Converts a display name to lowercase ASCII words separated by hyphens.
 * @returns An empty string if the name contains no usable letters or digits.
 */
function slug(name: string) {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Creates the owner's project and its Development, Staging, and Production environments in one transaction.
 * @returns The project with its UUID-suffixed key and the three environment records.
 */
export async function create(ownerId: string, input: Details) {
  return db.transaction(async (tx) => {
    const id = randomUUID();
    const prefix = slug(input.name).slice(0, 63).replace(/-$/, "") || "project";
    const project = await repo.insertProject(
      tx,
      ownerId,
      id,
      `${prefix}-${id}`,
      input,
    );
    const defaults = await repo.insertDefaults(tx, id, [
      "Development",
      "Staging",
      "Production",
    ]);
    return { ...project, environments: defaults };
  });
}

/**
 * Returns one page of the owner's projects, ordered by creation time and then ID.
 * @param ownerId - Id of the Project owner. 
 * @param page - One-based page number.
 * @param limit - Maximum number of projects per page.
 */
export const list = repo.list;

/**
 * Loads the owner's project with its environments ordered by name.
 * @throws {ManagementError} 404 if the project is missing or belongs to another owner.
 */
export async function get(ownerId: string, id: string) {
  const project = await repo.details(ownerId, id);
  if (!project) throw new ManagementError(404, "Project not found");
  return project;
}

/**
 * Updates the owner's project name, description, or both. A null description clears it.
 * @returns The updated project.
 * @throws {ManagementError} 404 if the project is missing or belongs to another owner.
 */
export async function update(ownerId: string, id: string, changes: Changes) {
  const project = await repo.editProject(ownerId, id, changes);
  if (!project) throw new ManagementError(404, "Project not found");
  return project;
}

/**
 * Locks the owner's project row before running the action in the same transaction.
 * @returns The action's result after commit. A rejected action rolls back the transaction.
 * @throws {ManagementError} 404 if the project is missing or belongs to another owner.
 */
export function withProject<T>(
  ownerId: string,
  id: string,
  action: (tx: repo.Transaction) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    if (!(await repo.lockProject(tx, ownerId, id)))
      throw new ManagementError(404, "Project not found");
    return action(tx);
  });
}

/**
 * Deletes the owner's project and its environments after checking dependent records under lock.
 * @throws {ManagementError} 404 if the project is inaccessible, or 409 if it has flags, API keys, or evaluation history.
 */
export function remove(ownerId: string, id: string) {
  return withProject(ownerId, id, async (tx) => {
    if (await repo.projectHasDependents(tx, id))
      throw new ManagementError(
        409,
        "Project contains feature flags, API keys, or evaluation history",
      );
    await repo.deleteProject(tx, ownerId, id);
  });
}

/**
 * Creates an environment and a disabled configuration for each existing project flag in one transaction.
 * @param input - Validated environment details. An omitted key is derived from the name.
 * @throws {ManagementError} 400 if a key cannot be derived, 404 if the project is inaccessible,
 *   or 409 if the key is already used in the project.
 */
export function addEnvironment(
  ownerId: string,
  projectId: string,
  input: Details & { key?: string },
) {
  return withProject(ownerId, projectId, async (tx) => {
    const key = input.key ?? slug(input.name).slice(0, 100).replace(/-$/, "");
    if (!key)
      throw new ManagementError(
        400,
        "Provide an environment key for this name",
      );
    const environment = await repo.insertEnvironment(tx, projectId, key, input);
    if (!environment)
      throw new ManagementError(
        409,
        "Environment key already exists in this project",
      );
    await repo.initializeConfigurations(tx, projectId, environment.id);
    return environment;
  });
}

/**
 * Lists the owner's project environments in name order, breaking ties by ID.
 * @throws {ManagementError} 404 if the project is missing or belongs to another owner.
 */
export async function listEnvironments(ownerId: string, projectId: string) {
  return (await get(ownerId, projectId)).environments;
}

/**
 * Looks up an environment by ID within the owner's project.
 * @throws {ManagementError} 404 if the environment cannot be found under that owner and project.
 */
export async function getEnvironment(
  ownerId: string,
  projectId: string,
  id: string,
) {
  const environment = await repo.findEnvironment(ownerId, projectId, id);
  if (!environment) throw new ManagementError(404, "Environment not found");
  return environment;
}

/**
 * Updates an environment's name, description, or both under a lock on the owner's project.
 * @returns The updated environment.
 * @throws {ManagementError} 404 if the project is inaccessible or the environment is outside it or missing.
 */
export function updateEnvironment(
  ownerId: string,
  projectId: string,
  id: string,
  changes: Changes,
) {
  return withProject(ownerId, projectId, async (tx) => {
    const environment = await repo.editEnvironment(tx, projectId, id, changes);
    if (!environment) throw new ManagementError(404, "Environment not found");
    return environment;
  });
}

/**
 * Locks the owner's project and the target environment, checks dependencies, and deletes the environment.
 * @throws {ManagementError} 404 if the environment cannot be found under that owner and project,
 *   or 409 if flag configurations or API keys reference it.
 */
export function removeEnvironment(
  ownerId: string,
  projectId: string,
  id: string,
) {
  return withProject(ownerId, projectId, async (tx) => {
    const environment = await repo.lockEnvironment(tx, projectId, id);
    if (!environment) throw new ManagementError(404, "Environment not found");
    if (await repo.environmentHasDependents(tx, id))
      throw new ManagementError(
        409,
        "Environment contains flag configurations or API keys",
      );
    await repo.deleteEnvironment(tx, projectId, id);
  });
}
