"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/provider";
import { pageSize } from "@/features/projects/queries";
import { validId } from "@/features/projects/model";
import { keysApi } from "./api";
import { listKey, listScope, type Issued, type Scope } from "./model";

export function useKeys(scope: Scope, page: number) {
  const auth = useAuth();
  return useQuery({
    queryKey: listKey(scope, page, pageSize),
    enabled:
      validId(scope.projectId) &&
      validId(scope.environmentId) &&
      auth.status === "authenticated",
    queryFn: ({ signal }) => keysApi.list(scope, page, pageSize, signal),
    refetchOnWindowFocus: "always",
  });
}

// Creation bypasses the mutation cache entirely. Only the mounted dialog owns its result.
export function useCreateKey() {
  const client = useQueryClient();
  return async (scope: Scope, name: string): Promise<Issued> => {
    try {
      return await keysApi.create(scope, name);
    } finally {
      void client.invalidateQueries({ queryKey: listScope(scope) });
    }
  };
}
export function useRevokeKey() {
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: ({ id }: Scope & { id: string }) => keysApi.revoke(id),
    onSettled: (_data, _error, scope) =>
      client.invalidateQueries({ queryKey: listScope(scope) }),
  });
}
