"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/provider";
import { projectKeys, validId, type Patch } from "../projects/model";
import { environmentsApi } from "./api";
import type { CreateEnvironment, Environment } from "./model";
import { ApiError } from "@/lib/api-client";
import { flagKeys } from "@/features/flags/model";

const listKey = (projectId: string) =>
  [...projectKeys.scope(projectId), "environments"] as const;
const detailKey = (projectId: string, id: string) =>
  [...listKey(projectId), id] as const;

export function useEnvironments(projectId: string) {
  const auth = useAuth();
  
  return useQuery({
    queryKey: listKey(projectId),
    enabled: validId(projectId) && auth.status === "authenticated",
    queryFn: ({ signal }) => environmentsApi.list(projectId, signal),
  });
}

type Operation =
  | { kind: "create"; values: CreateEnvironment }
  | { kind: "update"; id: string; values: Patch }
  | { kind: "delete"; id: string };

export function useEnvironmentMutation(projectId: string) {
  const client = useQueryClient();
  const list = listKey(projectId);

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: list, exact: true }),
      client.invalidateQueries({ queryKey: projectKeys.detail(projectId) }),
    ]);
  }

  return useMutation({
    mutationFn: async (op: Operation) => {
      if (op.kind === "create")
        return environmentsApi.create(projectId, op.values);
      if (op.kind === "update")
        return environmentsApi.update(projectId, op.id, op.values);
      await environmentsApi.remove(projectId, op.id);
    },
    onSuccess: async (saved, op) => {
      await client.cancelQueries({ queryKey: list });
      if (saved) client.setQueryData(detailKey(projectId, saved.id), saved);
      else if (op.kind === "delete")
        client.removeQueries({ queryKey: detailKey(projectId, op.id) });
      client.setQueryData<Environment[]>(list, (old) => {
        if (!old) return old;
        if (op.kind === "delete") return old.filter((env) => env.id !== op.id);
        if (!saved) return old;
        return [...old.filter((env) => env.id !== saved.id), saved].sort(
          (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
        );
      });
      await Promise.all([
        refresh(),
        op.kind !== "update" && client.invalidateQueries({queryKey: flagKeys.scope(projectId)}),
      ]);
    },
    onError: async (error, op) => {
      if (error instanceof ApiError && error.status === 404) {
        if (op.kind !== "create")
          client.removeQueries({ queryKey: detailKey(projectId, op.id) });
        await refresh();
      }
    },
  });
}
