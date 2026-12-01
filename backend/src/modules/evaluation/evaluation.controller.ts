import type { RequestHandler } from "express";
import { evaluationQuery, flagParams } from "./evaluation.validation";
import { evaluateAllFlags, evaluateFlag } from "./evaluation.service";

/** Validates the flag key from the URL and returns its boolean value in the API key's environment. */
export const get: RequestHandler = async (req, res) => {
  const { flagKey } = flagParams.parse(req.params);
  const { targetingKey } = evaluationQuery.parse(req.query);
  res.json(await evaluateFlag(req.apiKeyAuth!, flagKey, targetingKey));
};

/** Returns the authenticated environment's complete snapshot as a map of flag keys to booleans. */
export const list: RequestHandler = async (req, res) => {
  const { targetingKey } = evaluationQuery.parse(req.query);
  res.json(await evaluateAllFlags(req.apiKeyAuth!, targetingKey));
};
