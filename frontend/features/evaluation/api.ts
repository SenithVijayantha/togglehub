import axios from "axios";
import { ApiError, normalizeApiError } from "@/lib/api-client";
import { env } from "@/lib/env";
import {
  apiKeyHeader,
  buildEvaluationUrl,
  parseResult,
  type EvaluationOutcome,
  type EvaluationRequest,
} from "./model";

/**
 * Sends evaluation requests with the environment API key only. This client has no bearer interceptor,
 * no cookies, and no refresh flow, so an invalid key cannot affect the dashboard session.
 */
export const evaluationClient = axios.create({
  timeout: 10_000,
  withCredentials: false,
  headers: { Accept: "application/json" },
});

/**
 * Sends one explicit evaluation. Cancellation rejects with an Axios cancel error.
 * Every other failure is converted to an outcome, so raw Axios errors (which include the API key header) never escape.
 */
export async function sendEvaluation(
  request: EvaluationRequest,
  apiKey: string,
  signal: AbortSignal,
): Promise<EvaluationOutcome> {
  const url = buildEvaluationUrl(env.apiUrl, request);
  const started = performance.now();
  try {
    const response = await evaluationClient.get<unknown>(url, {
      headers: { [apiKeyHeader]: apiKey },
      signal,
    });
    const durationMs = performance.now() - started;
    const result = parseResult(request, response.data);
    if (!result)
      return {
        durationMs,
        httpStatus: response.status,
        body: response.data,
        failure: {
          kind: "invalid-response",
          message: "The API response did not match the evaluation format.",
        },
      };
    return { durationMs, httpStatus: response.status, body: response.data, result };
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    const durationMs = performance.now() - started;
    const body = axios.isAxiosError(error) ? error.response?.data : undefined;
    const normalized = normalizeApiError(error);
    if (normalized instanceof ApiError)
      return {
        durationMs,
        httpStatus: normalized.status,
        body,
        failure: {
          kind: normalized.kind,
          message: normalized.message,
          status: normalized.status,
          fields: normalized.fields,
        },
      };
    return {
      durationMs,
      failure: {
        kind: "network",
        message: "The evaluation request could not be completed.",
      },
    };
  }
}
