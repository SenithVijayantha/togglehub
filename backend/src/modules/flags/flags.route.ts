import express from "express";
import * as controller from "./flags.controller";

/** Handles the flag collection under `/projects/:projectId/flags`, inheriting the parent project ID. */
export const projectFlagsRouter = express.Router({ mergeParams: true });
projectFlagsRouter.post("/", controller.create);
projectFlagsRouter.get("/", controller.list);

/** Handles individual flags and their environment configurations under `/flags`. */
export const flagsRouter = express.Router();
flagsRouter.get("/:flagId", controller.get);
flagsRouter.patch("/:flagId", controller.update);
flagsRouter.delete("/:flagId", controller.remove);
flagsRouter.patch(
  "/:flagId/environments/:environmentId",
  controller.updateConfiguration,
);
