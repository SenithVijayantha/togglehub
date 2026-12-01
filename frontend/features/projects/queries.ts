"use client";
import {
  keepPreviousData,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "@/features/auth/provider";
import { projectsApi } from "./api";
import { projectKeys, validId, type ProjectDetail, type Patch } from "./model";

export const pageSize = 12;

export function useProjects(page: number, visible = true) {
  const auth = useAuth();
  return useQuery({
    queryKey: projectKeys.list(page, pageSize),
    enabled: visible && auth.status === "authenticated",
    queryFn: ({ signal }) => projectsApi.list(page, pageSize, signal),
    placeholderData: keepPreviousData,
  });
}

export function useProject(id: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: projectKeys.detail(id),
    enabled: validId(id) && auth.status === "authenticated",
    queryFn: ({ signal }) => projectsApi.detail(id, signal),
  });
}

export function useSaveProject(id?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: Patch) => {
      if (id) {
        const project = await projectsApi.update(id, input);
        await client.cancelQueries({ queryKey: projectKeys.detail(id) });
        client.setQueryData<ProjectDetail>(projectKeys.detail(id), (old) =>
          old ? { ...old, ...project } : undefined,
        );
        return project;
      }
      const project = await projectsApi.create(input);
      client.setQueryData(projectKeys.detail(project.id), project);
      return project;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.lists }),
  });
}

export function useDeleteProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: projectsApi.remove,
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: projectKeys.scope(id) });
      return client.invalidateQueries({ queryKey: projectKeys.lists });
    },
  });
}
