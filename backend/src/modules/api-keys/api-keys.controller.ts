import type { RequestHandler } from "express";
import { pagination } from "../projects/projects.validation";
import {
  createApiKey,
  environmentParams,
  keyParams,
} from "./api-keys.validation";
import * as service from "./api-keys.service";

/** Creates a named environment key and responds with 201, its metadata, and the plaintext key. */
export const create: RequestHandler = async (req, res) => {
  const { projectId, environmentId } = environmentParams.parse(req.params);
  const { name } = createApiKey.parse(req.body);
  const result = await service.create(
    req.auth!.userId,
    projectId,
    environmentId,
    name,
  );
  // The response contains the secret, so clients and proxies must avoid caching it.
  res.set("Cache-Control", "no-store").status(201).json(result);
};

/** Returns the requested page of API key metadata for the authenticated owner's environment. */
export const list: RequestHandler = async (req, res) => {
  const { projectId, environmentId } = environmentParams.parse(req.params);
  const { page, limit } = pagination.parse(req.query);
  const apiKeys = await service.list(
    req.auth!.userId,
    projectId,
    environmentId,
    page,
    limit,
  );
  res.json({ apiKeys });
};

/** Revokes the authenticated owner's key by ID and responds with 204. */
export const revoke: RequestHandler = async (req, res) => {
  const { apiKeyId } = keyParams.parse(req.params);
  await service.revoke(req.auth!.userId, apiKeyId);
  res.status(204).end();
};
