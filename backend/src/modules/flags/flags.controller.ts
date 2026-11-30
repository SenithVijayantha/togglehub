import type { RequestHandler } from "express";
import * as service from "./flags.service";
import * as schema from "./flags.validation";

/** Validates the project ID and request body, then responds with 201 and the created flag. */
export const create: RequestHandler = async (req, res) => {
  const projectId = schema.id.parse(req.params.projectId);
  const input = schema.createFlag.parse(req.body);
  const flag = await service.create(req.auth!.userId, projectId, input);
  res.status(201).json({ flag });
};

/** Returns the project's flags and their configurations in the `flags` array. */
export const list: RequestHandler = async (req, res) => {
  const flags = await service.list(
    req.auth!.userId,
    schema.id.parse(req.params.projectId),
  );
  res.json({ flags });
};

/** Returns the requested flag and its environment configurations to the project owner. */
export const get: RequestHandler = async (req, res) => {
  const flag = await service.get(
    req.auth!.userId,
    schema.id.parse(req.params.flagId),
  );
  res.json({ flag });
};

/** Applies a partial metadata update and returns the updated flag. */
export const update: RequestHandler = async (req, res) => {
  const flagId = schema.id.parse(req.params.flagId);
  const flag = await service.update(
    req.auth!.userId,
    flagId,
    schema.updateFlag.parse(req.body),
  );
  res.json({ flag });
};

/** Deletes the requested flag and responds with 204 on success. */
export const remove: RequestHandler = async (req, res) => {
  await service.remove(req.auth!.userId, schema.id.parse(req.params.flagId));
  res.status(204).end();
};

/** Accepts an explicit boolean state and returns the updated environment configuration. */
export const setEnabled: RequestHandler = async (req, res) => {
  const flagId = schema.id.parse(req.params.flagId);
  const environmentId = schema.id.parse(req.params.environmentId);
  const { enabled } = schema.updateConfiguration.parse(req.body);
  const configuration = await service.setEnabled(
    req.auth!.userId,
    flagId,
    environmentId,
    enabled,
  );
  res.json({ configuration });
};
