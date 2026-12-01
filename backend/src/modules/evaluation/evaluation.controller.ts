import type { RequestHandler } from "express";
import { flagParams } from "./evaluation.validation";
import { evaluateAllFlags, evaluateFlag } from "./evaluation.service";

/** Validates the flag key from the URL and returns its boolean value in the API key's environment. */
export const get: RequestHandler = async (req, res) => {
  const { flagKey } = flagParams.parse(req.params);
  res.json(await evaluateFlag(req.apiKeyAuth!, flagKey));
};

/** Returns the authenticated environment's complete snapshot as a map of flag keys to booleans. */
export const list: RequestHandler = async (req, res) => {
  res.json(await evaluateAllFlags(req.apiKeyAuth!));
};
