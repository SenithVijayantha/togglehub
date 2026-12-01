import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api-client";

/**
 * Creates an independent query cache. Data stays fresh for 30 seconds, and
 * inactive queries become eligible for garbage collection after five minutes.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        // Allow up to two retries for network failures, timeouts, and selected HTTP statuses.
        retry: (failures, error) =>
          failures < 2 &&
          error instanceof ApiError &&
          (error.kind !== "http" ||
            [408, 429, 500, 502, 503, 504].includes(error.status ?? 0)),
      },
      // A write may have reached the server even when the response was lost.
      mutations: { retry: false },
    },
  });
}

let browserClient: QueryClient | undefined;

/** Reuses the cache across browser renders. Each server call gets an isolated cache. */
export function getQueryClient() {
  if (typeof window === "undefined") return createQueryClient();
  return (browserClient ??= createQueryClient());
}
