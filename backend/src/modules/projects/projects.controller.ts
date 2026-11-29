import type { RequestHandler } from "express";
import * as service from "./projects.service";
import * as schema from "./projects.validation";

/**
 * Creates a project for the authenticated owner from a name and optional description.
 * Responds with 201 and the project, including its three default environments.
 */
export const create: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const project = await service.create(
    owner,
    schema.createProject.parse(req.body),
  );
  res.status(201).json({ project });
};

/**
 * Returns a page of the authenticated owner's projects.
 * The `page` and `limit` query parameters default to 1 and 50.
 */
export const list: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const { page, limit } = schema.pagination.parse(req.query);
  const projects = await service.list(owner, page, limit);
  res.status(200).json({ projects });
};

/**
 * Returns the owner's project and its environments by project ID.
 * Responds with 404 if the project is missing or belongs to another user.
 */
export const get: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  const project = await service.get(owner, projectId);
  res.status(200).json({ project });
};

/**
 * Updates the name, description, or both for the owner's project.
 * A null description clears it. Responds with 200 and the updated project.
 */
export const update: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  const project = await service.update(
    owner,
    projectId,
    schema.updateDetails.parse(req.body),
  );
  res.status(200).json({ project });
};

/**
 * Deletes the owner's project and its environments and responds with 204.
 * Flags, API keys, or evaluation history block deletion with 409.
 */
export const remove: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  await service.remove(owner, projectId);
  res.sendStatus(204);
};

/**
 * Creates an environment in the owner's project using the supplied or generated key.
 * Responds with 201 and the environment, or 409 if the project already uses that key.
 */
export const addEnvironment: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  const environment = await service.addEnvironment(
    owner,
    projectId,
    schema.createEnvironment.parse(req.body),
  );
  res.status(201).json({ environment });
};

/**
 * Returns the environments belonging to the requested project.
 * Responds with 404 if the project is missing or belongs to another user.
 */
export const listEnvironments: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  const environments = await service.listEnvironments(owner, projectId);
  res.status(200).json({ environments });
};

/**
 * Returns an environment by ID within the owner's project.
 * Responds with 404 if the environment cannot be found under that project.
 */
export const getEnvironment: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  const environmentId = schema.projectId.parse(req.params.environmentId);
  const environment = await service.getEnvironment(
    owner,
    projectId,
    environmentId,
  );
  res.status(200).json({ environment });
};

/**
 * Updates an environment's name, description, or both within the owner's project.
 * Responds with 200 and the updated environment. Its key is fixed at creation.
 */
export const updateEnvironment: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  const environmentId = schema.projectId.parse(req.params.environmentId);
  const environment = await service.updateEnvironment(
    owner,
    projectId,
    environmentId,
    schema.updateDetails.parse(req.body),
  );
  res.status(200).json({ environment });
};

/**
 * Deletes an environment from the owner's project and responds with 204.
 * Flag configurations or API keys associated with the environment block deletion with 409.
 */
export const removeEnvironment: RequestHandler = async (req, res) => {
  const owner = req.auth!.userId;
  const projectId = schema.projectId.parse(req.params.projectId);
  const environmentId = schema.projectId.parse(req.params.environmentId);
  await service.removeEnvironment(owner, projectId, environmentId);
  res.sendStatus(204);
};
