"use client";
import {
  useQuery,
  useMutation,
  useQueryClient,
  useIsMutating,
  type QueryClient,
} from "@tanstack/react-query";
import { useAuth } from "../auth/provider";
import { validId, type Patch } from "../projects/model";
import { flagsApi } from "./api";
import { ApiError } from "@/lib/api-client";
import { projectKeys } from "../projects/model";
import {
  flagKeys,
  replaceConfiguration,
  type FlagDetails,
  type Configuration,
  type Change,
} from "./model";

export function useFlags(p: string) {
  const auth = useAuth();

  return useQuery({
    queryKey: flagKeys.list(p),
    enabled: validId(p) && auth.status === "authenticated",
    queryFn: ({ signal }) => flagsApi.list(p, signal),
  });
}

export function useFlag(p: string, id: string) {
  const auth = useAuth();

  return useQuery({
    queryKey: flagKeys.detail(p, id),
    enabled: validId(p) && validId(id) && auth.status === "authenticated",
    queryFn: ({ signal }) => flagsApi.detail(p, id, signal),
  });
}

type Operation =
  | {
      kind: "create";
      values: { name: string; key: string; description: string | null };
    }
  | { kind: "update"; id: string; values: Patch }
  | { kind: "delete"; id: string };

  export function useFlagMutation(p: string) {

  const client = useQueryClient();
  
  return useMutation({
    mutationFn: async (op: Operation) => {
      if (op.kind === "create") return flagsApi.create(p, op.values);
      if (op.kind === "update") return flagsApi.update(op.id, op.values);
      await flagsApi.remove(op.id);
    },
    onSuccess: async (saved, op) => {
      if (op.kind === "delete") {
        await client.cancelQueries({ queryKey: flagKeys.scope(p) });
        client.removeQueries({ queryKey: flagKeys.detail(p, op.id) });
        client.setQueryData<FlagDetails[]>(flagKeys.list(p), (old) =>
          old?.filter((f) => f.id !== op.id),
        );
      }
      if (saved)
        client.setQueryData<FlagDetails>(flagKeys.detail(p, saved.id), (old) =>
          old ? { ...old, ...saved } : undefined,
        );
      await client.invalidateQueries({ queryKey: flagKeys.list(p) });
    },
    onError: () => client.invalidateQueries({ queryKey: flagKeys.scope(p) }),
  });
}

function write(client: QueryClient, c: Configuration) {
  client.setQueryData<FlagDetails[]>(flagKeys.list(c.projectId), (old) =>
    old?.map((f) => replaceConfiguration(f, c)),
  );
  client.setQueryData<FlagDetails>(
    flagKeys.detail(c.projectId, c.flagId),
    (old) => old && replaceConfiguration(old, c),
  );
}

export function useConfiguration(c: Configuration) {
  const client = useQueryClient(),
    key = flagKeys.config(c);
  const pending = useIsMutating({ mutationKey: key }) > 0;
  const mutation = useMutation({
    mutationKey: key,
    mutationFn: ({
      before,
      change,
    }: {
      before: Configuration;
      change: Change;
    }) => flagsApi.configure(before, change),
    onMutate: async ({ before, change }) => {
      await Promise.all(
        [
          flagKeys.list(before.projectId),
          flagKeys.detail(before.projectId, before.flagId),
        ].map((queryKey) => client.cancelQueries({ queryKey })),
      );
      if (change.enabled !== undefined)
        write(client, { ...before, enabled: change.enabled });
      return before;
    },
    onSuccess: (saved) => write(client, saved),
    onError: (_error, { change }, before) => {
      if (before && change.enabled !== undefined) write(client, before);
    },
    onSettled: async (_data, _error, { before }) => {
      // The last concurrent write revalidates shared snapshots without disturbing other optimistic toggles.
      const scope = flagKeys.scope(before.projectId);
      await client.invalidateQueries({
        queryKey: scope,
        refetchType:
          client.isMutating({ mutationKey: scope }) <= 1 ? "active" : "none",
      });
      if (_error instanceof ApiError && _error.status === 404)
        await client.invalidateQueries({
          queryKey: [...projectKeys.scope(before.projectId), "environments"],
        });
    },
  });
  
  return {
    pending,
    save: (change: Change) => {
      if (client.isMutating({ mutationKey: key }))
        throw new Error("A change is already pending for this configuration.");
      return mutation.mutateAsync({ before: c, change });
    },
  };
}
