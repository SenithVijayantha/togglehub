import express from "express";
import cors from "cors";
import { handleRequestError } from "../../http/errors";
import { env } from "../../config/env";
import { requireAuthentication } from "../auth/auth.middleware";
import * as controller from "./projects.controller";
import { projectFlagsRouter } from "../flags/flags.route";
import { environmentApiKeysRouter } from "../api-keys/api-keys.route";
import {
  list as listEvaluations,
  summaryStats,
  timeseriesStats,
  topFlagStats,
} from "../evaluation-history/evaluation-history.controller";

const router = express.Router();
export const managementMiddleware = [
  cors({
    origin: env.CORS_ORIGIN,
    allowedHeaders: ["Authorization", "Content-Type"],
  }),
  requireAuthentication,
  express.json(),
];
router.use(managementMiddleware);
router.get("/:projectId/evaluations", listEvaluations);
router.get("/:projectId/evaluations/summary", summaryStats);
router.get("/:projectId/evaluations/timeseries", timeseriesStats);
router.get("/:projectId/evaluations/flags", topFlagStats);
router.use(
  "/:projectId/environments/:environmentId/api-keys",
  environmentApiKeysRouter,
);
router.use("/:projectId/flags", projectFlagsRouter);
router.post("/", controller.create);
router.get("/", controller.list);
router.get("/:projectId", controller.get);
router.patch("/:projectId", controller.update);
router.delete("/:projectId", controller.remove);
router.post("/:projectId/environments", controller.addEnvironment);
router.get("/:projectId/environments", controller.listEnvironments);
router.get(
  "/:projectId/environments/:environmentId",
  controller.getEnvironment,
);
router.patch(
  "/:projectId/environments/:environmentId",
  controller.updateEnvironment,
);
router.delete(
  "/:projectId/environments/:environmentId",
  controller.removeEnvironment,
);

export const handleManagementError = handleRequestError(
  "Project management request failed",
);
router.use(handleManagementError);
export default router;
