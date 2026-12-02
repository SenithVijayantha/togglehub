import { apiClient } from "@/lib/api-client";
import type { Patch } from "../projects/model";
import type { Environment, CreateEnvironment } from "./model";

const collection = (projectId: string) =>
  "/projects/" + projectId + "/environments";

export const environmentsApi = {
  async list(projectId: string, signal: AbortSignal) {
    return (
      await apiClient.get<{ environments: Environment[] }>(
        collection(projectId),
        { signal },
      )
    ).data.environments;
  },
  async detail(projectId: string, id: string, signal: AbortSignal) {
    return (
      await apiClient.get<{ environment: Environment }>(
        collection(projectId) + "/" + id,
        { signal },
      )
    ).data.environment;
  },
  async create(projectId: string, input: CreateEnvironment) {
    return (
      await apiClient.post<{ environment: Environment }>(
        collection(projectId),
        input,
      )
    ).data.environment;
  },
  async update(projectId: string, id: string, input: Patch) {
    return (
      await apiClient.patch<{ environment: Environment }>(
        collection(projectId) + "/" + id,
        input,
      )
    ).data.environment;
  },
  async remove(projectId: string, id: string) {
    await apiClient.delete(collection(projectId) + "/" + id);
  },
};
