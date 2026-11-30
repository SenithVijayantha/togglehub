import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import { ZodError } from "zod";
import { env } from "../../config/env";
import { requireAuthentication } from "../auth/auth.middleware";
import * as controller from "./projects.controller";
import { ManagementError } from "./projects.service";
import { projectFlagsRouter } from "../flags/flags.route";
import { environmentApiKeysRouter } from "../api-keys/api-keys.route";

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

export const handleManagementError: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) return next(error);
  if (error instanceof ManagementError) {
    res.status(error.status).json({ error: error.message });
  } else if (error instanceof ZodError) {
    res.status(400).json({
      error: "Invalid request",
      fields: error.issues.map((issue) => issue.path.join(".")),
    });
  } else if (
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number" &&
    [400, 413, 415].includes(error.status)
  ) {
    res.status(error.status).json({ error: "Invalid request body" });
  } else {
    res.status(500).json({ error: "Project management request failed" });
  }
};
router.use(handleManagementError);
export default router;
