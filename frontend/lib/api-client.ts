import axios from "axios";
import { installAccess } from "@/features/auth/transport";
import { env } from "./env";
import { apiErrorResponse } from "@/types/api";

/**
 * Classifies a request failure for UI messages and query retry decisions.
 * HTTP failures carry the response status and may include backend validation field paths.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: "http" | "network" | "timeout",
    readonly status?: number,
    readonly fields?: string[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Calls the configured Express API with browser credentials and a ten-second timeout. */
export const apiClient = axios.create({
  baseURL: env.apiUrl,
  withCredentials: true,
  timeout: 10_000,
  headers: { Accept: "application/json" },
});

installAccess(apiClient);

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // Preserve cancellation so callers can recognize an intentionally aborted request.
    if (!axios.isAxiosError<unknown>(error) || axios.isCancel(error))
      throw error;
    if (error.response) {
      // Proxies can return HTML or an empty body. Keep the HTTP status even in that case.
      const body = apiErrorResponse.safeParse(error.response.data);
      throw new ApiError(
        body.data?.error ?? error.message,
        "http",
        error.response.status,
        body.data?.fields,
      );
    }
    // A timeout can also have a request object, so check its code before the network fallback.
    if (error.code === "ETIMEDOUT" || error.code === "ECONNABORTED") {
      throw new ApiError("The API request timed out.", "timeout");
    }
    if (error.request)
      throw new ApiError("Could not reach the API.", "network");
    throw error;
  },
);
