import type { RequestHandler } from "express";
import { projectId } from "../projects/projects.validation";
import { history, summary, timeseries, topFlags } from "./evaluation-history.service";
import {
  historyQuery,
  summaryQuery,
  timeseriesQuery,
  topFlagsQuery,
} from "./evaluation-history.validation";

export const list: RequestHandler = async (req, res) => {
  const id = projectId.parse(req.params.projectId);
  res.json(await history(req.auth!.userId, id, historyQuery.parse(req.query)));
};

export const summaryStats: RequestHandler = async (req, res) => {
  const id = projectId.parse(req.params.projectId);
  res.json(await summary(req.auth!.userId, id, summaryQuery.parse(req.query)));
};

export const timeseriesStats: RequestHandler = async (req, res) => {
  const id = projectId.parse(req.params.projectId);
  res.json(await timeseries(req.auth!.userId, id, timeseriesQuery.parse(req.query)));
};

export const topFlagStats: RequestHandler = async (req, res) => {
  const id = projectId.parse(req.params.projectId);
  res.json(await topFlags(req.auth!.userId, id, topFlagsQuery.parse(req.query)));
};
