import { Router } from "express";
import { handleRequestError } from "../../http/errors";
import { requireApiKeyAuthentication } from "../api-keys/api-keys.middleware";
import * as controller from "./evaluation.controller";

/** Serves single-flag and bulk evaluation under `/api/v1/evaluate`. */
export const evaluationRouter = Router();
// Set the cache policy before authentication so it also applies to rejected requests.
evaluationRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
// Both controllers rely on this middleware to populate req.apiKeyAuth.
evaluationRouter.use(requireApiKeyAuthentication);
evaluationRouter.get("/", controller.list);
evaluationRouter.get("/:flagKey", controller.get);
evaluationRouter.use(handleRequestError("Feature flag evaluation failed"));
