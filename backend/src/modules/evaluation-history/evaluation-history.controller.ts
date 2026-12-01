import type { RequestHandler } from "express";
import { projectId } from "../projects/projects.validation";
import { history } from "./evaluation-history.service";
import { historyQuery } from "./evaluation-history.validation";

export const list: RequestHandler = async (req, res) => {
  const id = projectId.parse(req.params.projectId);
  res.json(await history(req.auth!.userId, id, historyQuery.parse(req.query)));
};
