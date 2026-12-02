import { apiClient } from "@/lib/api-client";
import { scopedMetadata, type Issued, type Scope } from "./model";

const path = (s: Scope) =>
  `/projects/${s.projectId}/environments/${s.environmentId}/api-keys`;
export const keysApi = {
  async list(scope: Scope, page: number, limit: number, signal?: AbortSignal) {
    const { data } = await apiClient.get<{ apiKeys: unknown[] }>(path(scope), {
      params: { page, limit },
      signal,
    });

    return data.apiKeys.map((row) => scopedMetadata(row, scope));
  },
  async create(scope: Scope, name: string): Promise<Issued> {
    const { data } = await apiClient.post<Issued>(path(scope), { name });
    
    return { apiKey: scopedMetadata(data.apiKey, scope), key: data.key };
  },
  async revoke(id: string) {
    await apiClient.delete(`/api-keys/${id}`);
  },
};
