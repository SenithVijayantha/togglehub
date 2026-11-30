import { Router } from "express";
import * as controller from "./api-keys.controller";

export const environmentApiKeysRouter = Router({ mergeParams: true });
environmentApiKeysRouter.post("/", controller.create);
environmentApiKeysRouter.get("/", controller.list);

export const apiKeysRouter = Router();
apiKeysRouter.delete("/:apiKeyId", controller.revoke);
