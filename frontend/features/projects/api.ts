import { apiClient } from "@/lib/api-client";
import type { Project, ProjectDetail, Patch } from "./model";
export const projectsApi = {
  async list(page: number, limit: number, signal: AbortSignal) {
    return (
      await apiClient.get<{ projects: Project[] }>("/projects", {
        params: { page, limit },
        signal,
      })
    ).data.projects;
  },
  async detail(id: string, signal: AbortSignal) {
    return (
      await apiClient.get<{ project: ProjectDetail }>("/projects/" + id, {
        signal,
      })
    ).data.project;
  },
  async create(input: Patch) {
    return (
      await apiClient.post<{ project: ProjectDetail }>("/projects", input)
    ).data.project;
  },
  async update(id: string, input: Patch) {
    return (
      await apiClient.patch<{ project: Project }>("/projects/" + id, input)
    ).data.project;
  },
  async remove(id: string) {
    await apiClient.delete("/projects/" + id);
  },
};
