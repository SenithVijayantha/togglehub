import { z } from "zod";
import type { KeyMetadata } from "@/features/api-keys/model";
import type { Configuration } from "@/features/flags/model";

/** Header that carries the environment API key. Dashboard access tokens never use this header. */
export const apiKeyHeader = "X-API-Key";
export const redactedKey = "[REDACTED]";
export const placeholderKey = "YOUR_API_KEY";
export const targetingKeyMaxLength = 256;
export const historyLimit = 10;
/** Matches the backend `apiKeyFormat`. Keys are `th_` followed by 43 base64url characters. */
export const apiKeyPattern = /^th_[A-Za-z0-9_-]{43}$/;
/** The first characters of every key. The backend stores them as the display prefix. */
export const keyPrefixLength = 11;

export type EvaluationMode = "single" | "batch";

export type EvaluationRequest =
  | { mode: "single"; flagKey: string; targetingKey?: string }
  | { mode: "batch"; targetingKey?: string };

export type EvaluationResult =
  | { mode: "single"; key: string; enabled: boolean }
  | { mode: "batch"; flags: Record<string, boolean> };

export interface Failure {
  kind: "http" | "network" | "timeout" | "invalid-response";
  message: string;
  status?: number;
  fields?: string[];
}

/** The request with the credential replaced. Only this shape is stored, displayed, or copied. */
export interface SanitizedRequest {
  method: "GET";
  url: string;
  headers: Record<typeof apiKeyHeader, typeof redactedKey>;
}

export interface EvaluationOutcome {
  durationMs: number;
  httpStatus?: number;
  body?: unknown;
  result?: EvaluationResult;
  failure?: Failure;
}

export interface EvaluationRecord extends EvaluationOutcome {
  id: string;
  startedAt: number;
  request: EvaluationRequest;
  sanitized: SanitizedRequest;
  /** Prefix-hint status for the key used to send this request. The key itself is never stored. */
  keyMatch?: PrefixMatch["status"];
}

/** Response bodies documented by GET /evaluate/{flagKey} and GET /evaluate. */
export const singleResponse = z.object({ key: z.string(), enabled: z.boolean() });
export const batchResponse = z.object({ flags: z.record(z.string(), z.boolean()) });

export function evaluationPath(request: EvaluationRequest) {
  return request.mode === "single"
    ? "/evaluate/" + encodeURIComponent(request.flagKey)
    : "/evaluate";
}

/**
 * Builds the endpoint URL for the configured API base. Percent-encoding keeps identifiers unambiguous,
 * and an omitted identifier is left out of the query string because the backend rejects empty values.
 */
export function buildEvaluationUrl(baseUrl: string, request: EvaluationRequest) {
  const root = baseUrl.replace(/\/$/, "");
  const query =
    request.targetingKey === undefined
      ? ""
      : "?targetingKey=" + encodeURIComponent(request.targetingKey);
  return root + evaluationPath(request) + query;
}

export function sanitize(url: string): SanitizedRequest {
  return { method: "GET", url, headers: { [apiKeyHeader]: redactedKey } };
}

export function parseResult(request: EvaluationRequest, body: unknown): EvaluationResult | undefined {
  if (request.mode === "single") {
    const parsed = singleResponse.safeParse(body);
    return parsed.success && parsed.data.key === request.flagKey
      ? { mode: "single", key: parsed.data.key, enabled: parsed.data.enabled }
      : undefined;
  }
  const parsed = batchResponse.safeParse(body);
  return parsed.success ? { mode: "batch", flags: parsed.data.flags } : undefined;
}

export type TargetingKeyParse =
  | { ok: true; value?: string }
  | { ok: false; message: string };

/**
 * Applies the backend's identifier rules: 1 to 256 characters with at least one non-space character.
 * An empty field means the identifier is omitted. Surrounding spaces are rejected here because they
 * change the bucket that the identifier maps to.
 */
export function parseTargetingKey(raw: string): TargetingKeyParse {
  if (raw === "") return { ok: true, value: undefined };
  if (raw.length > targetingKeyMaxLength)
    return {
      ok: false,
      message: `Use at most ${targetingKeyMaxLength} characters (${raw.length} entered).`,
    };
  if (raw.trim() === "")
    return { ok: false, message: "Enter a non-blank identifier, or clear the field to omit it." };
  if (raw !== raw.trim())
    return {
      ok: false,
      message: "Remove leading and trailing spaces. They change the identifier.",
    };
  return { ok: true, value: raw };
}

export interface Draft {
  mode: EvaluationMode;
  flagKey: string | null;
  targetingKey: string;
  apiKey: string;
  availableFlagKeys: string[];
}

export type DraftField = "apiKey" | "flagKey" | "targetingKey";
export type DraftErrors = Partial<Record<DraftField, string>>;

/**
 * Validates the form without changing it. `request` is present once the request-shaping fields are valid,
 * even before a key is pasted, so the preview can be shown. The send is allowed only when `errors` is empty.
 * The backend remains authoritative for flag existence and key validity.
 */
export function validateDraft(draft: Draft): {
  request?: EvaluationRequest;
  apiKey: string;
  errors: DraftErrors;
} {
  const errors: DraftErrors = {};
  const apiKey = draft.apiKey.trim();
  if (!apiKey) errors.apiKey = "Paste the API key for the selected environment.";
  else if (!apiKeyPattern.test(apiKey))
    errors.apiKey = "This is not a complete ToggleHub API key. Keys start with th_ and are shown only once when created.";

  const identifier = parseTargetingKey(draft.targetingKey);
  if (!identifier.ok) errors.targetingKey = identifier.message;

  let request: EvaluationRequest | undefined;
  if (draft.mode === "batch") {
    if (identifier.ok) request = { mode: "batch", targetingKey: identifier.value };
  } else if (!draft.flagKey) {
    errors.flagKey = "Select a feature flag to evaluate.";
  } else if (!draft.availableFlagKeys.includes(draft.flagKey)) {
    errors.flagKey = "This flag is no longer in the project. Select another flag.";
  } else if (identifier.ok) {
    request = { mode: "single", flagKey: draft.flagKey, targetingKey: identifier.value };
  }

  return { request, apiKey, errors };
}

/** Returns the rule-driven guidance for a failed request. It describes only what the backend reports. */
export function guidanceFor(failure: Failure): string {
  switch (failure.kind) {
    case "timeout":
      return "The API did not respond within 10 seconds. Check that the API is running and reachable, then evaluate again. Requests are never retried automatically, and the backend may already have recorded this attempt.";
    case "network":
      return "The browser could not get a response from the API. Check that the API is running at the configured base URL. A browser also reports a failure like this when the API does not allow requests from this dashboard origin (CORS).";
    case "invalid-response":
      return "The API responded, but the body did not match the documented evaluation format. Inspect the raw response below.";
  }
  switch (failure.status) {
    case 400:
      return "The API rejected a request parameter. Check the highlighted fields: flagKey must be a valid flag key, and the identifier must be 1 to 256 characters with at least one non-space character.";
    case 401:
      return "The API rejected this credential. It returns the same response for a missing, malformed, unknown, revoked, or expired key, so it cannot say which. Check that the full key was pasted, that it belongs to the selected environment, and that it is still active on the API keys page. Your dashboard session is not affected.";
    case 404:
      return "No feature flag with this key exists in the API key's project. The flag may have been deleted. Refresh the flag list and select another flag.";
    case 429:
      return "The API is limiting requests. Wait before evaluating again.";
    case 500:
      return "The API could not evaluate the request. A required configuration may be missing for this flag in this environment. Server details are not shown here; check the backend logs.";
    default:
      return "The API returned an unexpected error. Try again later, and check the backend logs if it continues.";
  }
}

export function statusLabel(status: number | undefined) {
  if (status === undefined) return "No HTTP response";
  const labels: Record<number, string> = {
    200: "OK",
    400: "Bad Request",
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    408: "Request Timeout",
    429: "Too Many Requests",
    500: "Internal Server Error",
    502: "Bad Gateway",
    503: "Service Unavailable",
    504: "Gateway Timeout",
  };
  return labels[status] ? `${status} ${labels[status]}` : String(status);
}

export function formatDuration(ms: number) {
  return `${Math.round(ms)} ms`;
}

/** Describes the evaluated value. A false value is a valid result, not a failure. */
export function valueLabel(enabled: boolean) {
  return enabled ? "True" : "False";
}

export function valueDescription(enabled: boolean) {
  return enabled
    ? "Feature available to the evaluated user."
    : "Feature unavailable to the evaluated user.";
}

export function summarize(flags: Record<string, boolean>) {
  const values = Object.values(flags);
  const enabled = values.filter(Boolean).length;
  return { total: values.length, enabled, disabled: values.length - enabled };
}

export type ValueFilter = "all" | "true" | "false";

export function filterFlags(flags: Record<string, boolean>, search: string, filter: ValueFilter) {
  const term = search.trim().toLowerCase();
  return Object.entries(flags)
    .filter(([key, value]) => {
      if (filter === "true" && !value) return false;
      if (filter === "false" && value) return false;
      return key.toLowerCase().includes(term);
    })
    .sort(([a], [b]) => a.localeCompare(b));
}

export function rolloutLabel(config: Configuration | undefined) {
  if (!config) return "Not configured in this environment";
  const state = config.enabled ? "Enabled" : "Disabled";
  return `${state} · ${config.rolloutPercentage}% rollout`;
}

/** Shell-safe single quoting. Single quotes inside the value become '\'' sequences. */
export function shellQuote(value: string) {
  return "'" + value.replace(/'/g, `'\\''`) + "'";
}

export function curlExample(url: string) {
  return [
    `curl ${shellQuote(url)} \\`,
    `  -H ${shellQuote(apiKeyHeader + ": " + placeholderKey)}`,
  ].join("\n");
}

export function fetchExample(url: string) {
  return [
    `// Store the key in a server-side environment variable. Never ship it to browsers.`,
    `const response = await fetch(${JSON.stringify(url)}, {`,
    `  headers: { "X-API-Key": process.env.TOGGLEHUB_API_KEY! },`,
    `});`,
    `if (!response.ok) throw new Error("Evaluation failed: HTTP " + response.status);`,
    `const body = await response.json();`,
  ].join("\n");
}

/** Generates a sample identifier only. It does not contribute to bucketing or evaluation. */
export function generateTestId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return "test-user-" + Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export type KeyPrefixCandidate = KeyMetadata;

export type PrefixMatch =
  | { status: "empty" }
  | { status: "incomplete" }
  | { status: "loading" }
  | { status: "unverifiable" }
  | { status: "selected"; key: KeyPrefixCandidate }
  | { status: "other"; key: KeyPrefixCandidate; environmentId: string }
  | { status: "unlisted" };

/**
 * Compares a supplied key's display prefix with key metadata from this project.
 * This is a hint, not verification. The API does not report which environment a key belongs to.
 */
export function matchKeyPrefix(
  apiKey: string,
  selectedEnvironmentId: string,
  groups: { environmentId: string; keys: KeyPrefixCandidate[] }[],
  loading: boolean,
  complete: boolean,
): PrefixMatch {
  const key = apiKey.trim();
  if (!key) return { status: "empty" };
  if (!apiKeyPattern.test(key)) return { status: "incomplete" };
  if (loading) return { status: "loading" };
  const prefix = key.slice(0, keyPrefixLength);
  const all = groups.flatMap((group) =>
    group.keys.filter((candidate) => candidate.keyPrefix === prefix),
  );
  const selected = all.find((candidate) => candidate.environmentId === selectedEnvironmentId);
  if (selected) return { status: "selected", key: selected };
  const other = all[0];
  if (other) return { status: "other", key: other, environmentId: other.environmentId };
  // Without every environment's list, an absence proves nothing.
  return complete ? { status: "unlisted" } : { status: "unverifiable" };
}
