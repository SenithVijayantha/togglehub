import { apiClient } from "@/lib/api-client";
import {
  historyPage,
  summaryResponse,
  timeseriesResponse,
  topFlagsResponse,
  type AnalyticsParams,
  type HistoryParams,
} from "./model";

const collection = (projectId: string) => "/projects/" + projectId + "/evaluations";

/** Management reads use the signed-in user's access token through the shared client. Keys are never needed. */
export const evaluationHistoryApi = {
  async list(projectId: string, params: HistoryParams, signal?: AbortSignal) {
    const { data } = await apiClient.get(collection(projectId), { params, signal });
    return historyPage.parse(data);
  },
  async summary(projectId: string, params: AnalyticsParams, signal?: AbortSignal) {
    const { data } = await apiClient.get(collection(projectId) + "/summary", { params, signal });
    return summaryResponse.parse(data);
  },
  async timeseries(
    projectId: string,
    params: AnalyticsParams & { bucket: "minute" | "hour" | "day" },
    signal?: AbortSignal,
  ) {
    const { data } = await apiClient.get(collection(projectId) + "/timeseries", { params, signal });
    return timeseriesResponse.parse(data);
  },
  async topFlags(projectId: string, params: AnalyticsParams & { limit: number }, signal?: AbortSignal) {
    const { data } = await apiClient.get(collection(projectId) + "/flags", { params, signal });
    return topFlagsResponse.parse(data);
  },
};
