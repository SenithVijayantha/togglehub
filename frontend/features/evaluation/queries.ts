"use client";
import { useQueries } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/provider";
import { keysApi } from "@/features/api-keys/api";
import { listKey } from "@/features/api-keys/model";
import type { Environment } from "@/features/environments/model";

/** The largest page the management API returns. Environments with more keys are only partly checked. */
export const keyCheckLimit = 100;

/** Reads key metadata (names, prefixes, status) for each environment. Plaintext keys never reach this cache. */
export function useEnvironmentKeyMetadata(environments: Environment[]) {
  const auth = useAuth();

  return useQueries({
    queries: environments.map((environment) => {
      const scope = { projectId: environment.projectId, environmentId: environment.id };
      
      return {
        queryKey: listKey(scope, 1, keyCheckLimit),
        enabled: auth.status === "authenticated",
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          keysApi.list(scope, 1, keyCheckLimit, signal),
      };
    }),
  });
}
