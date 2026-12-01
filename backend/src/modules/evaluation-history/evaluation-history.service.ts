import { RequestError } from "../../http/errors";
import { logger } from "../../logger";
import type { ApiKeyAuthContext } from "../api-keys/api-keys.middleware";
import {
  insertEvents,
  listEvents,
  type EvaluatedFlag,
} from "./evaluation-history.repository";
import type { HistoryQuery } from "./evaluation-history.validation";

export async function recordEvaluations(
  scope: ApiKeyAuthContext,
  flags: EvaluatedFlag[],
) {
  if (!flags.length) return;
  try {
    await insertEvents(scope, flags, new Date());
  } catch {
    // Drizzle errors can contain bound parameters. Log operational context only.
    logger.warn(
      {
        projectId: scope.projectId,
        environmentId: scope.environmentId,
        eventCount: flags.length,
      },
      "Failed to record evaluation history",
    );
  }
}

export async function history(
  ownerId: string,
  projectId: string,
  filters: HistoryQuery,
) {
  const page = await listEvents(ownerId, projectId, filters);
  if (!page) throw new RequestError(404, "Project not found");
  return page;
}
