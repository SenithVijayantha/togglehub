import assert from "node:assert/strict";
import test from "node:test";
import axios, {
  AxiosError,
  CanceledError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import {
  buildEvaluationUrl,
  curlExample,
  fetchExample,
  filterFlags,
  generateTestId,
  guidanceFor,
  matchKeyPrefix,
  parseResult,
  parseTargetingKey,
  sanitize,
  shellQuote,
  summarize,
  validateDraft,
  type KeyPrefixCandidate,
} from "../features/evaluation/model";

const apiKey = "th_" + "A".repeat(43);
const base = "http://localhost:3000/api/v1";

function key(overrides: Partial<KeyPrefixCandidate>): KeyPrefixCandidate {
  return {
    id: "key",
    environmentId: "dev",
    name: "Worker",
    keyPrefix: apiKey.slice(0, 11),
    createdAt: "2026-01-01T00:00:00Z",
    expiresAt: null,
    revokedAt: null,
    ...overrides,
  };
}

test("endpoint URLs encode flag keys and identifiers and omit an absent identifier", () => {
  assert.equal(
    buildEvaluationUrl(base + "/", { mode: "single", flagKey: "new-checkout", targetingKey: "a b&c=d/é" }),
    base + "/evaluate/new-checkout?targetingKey=a%20b%26c%3Dd%2F%C3%A9",
  );
  assert.equal(
    buildEvaluationUrl(base, { mode: "single", flagKey: "dark_mode" }),
    base + "/evaluate/dark_mode",
  );
  assert.equal(buildEvaluationUrl(base, { mode: "batch" }), base + "/evaluate");
  assert.equal(
    buildEvaluationUrl(base, { mode: "batch", targetingKey: "user-1" }),
    base + "/evaluate?targetingKey=user-1",
  );
});

test("targetingKey rules mirror the backend and treat an empty field as omitted", () => {
  assert.deepEqual(parseTargetingKey(""), { ok: true, value: undefined });
  assert.deepEqual(parseTargetingKey("user-123"), { ok: true, value: "user-123" });
  assert.deepEqual(parseTargetingKey("x".repeat(256)), { ok: true, value: "x".repeat(256) });
  assert.equal(parseTargetingKey("x".repeat(257)).ok, false);
  assert.equal(parseTargetingKey("   ").ok, false);
  assert.equal(parseTargetingKey(" user-1").ok, false);
  assert.equal(parseTargetingKey("user-1 ").ok, false);
});

test("sanitized requests never contain the credential", () => {
  const sanitized = sanitize(buildEvaluationUrl(base, { mode: "batch", targetingKey: "u" }));
  assert.deepEqual(sanitized.headers, { "X-API-Key": "[REDACTED]" });
  assert.ok(!JSON.stringify(sanitized).includes(apiKey));
});

test("validation requires a complete key and a selected flag that still exists", () => {
  const draft = {
    mode: "single" as const,
    flagKey: "new-checkout",
    targetingKey: "",
    availableFlagKeys: ["new-checkout"],
  };
  assert.notEqual(validateDraft({ ...draft, apiKey: "" }).errors.apiKey, undefined);
  assert.notEqual(validateDraft({ ...draft, apiKey: "th_short" }).errors.apiKey, undefined);
  const valid = validateDraft({ ...draft, apiKey: "  " + apiKey + "  " });
  assert.deepEqual(valid.errors, {});
  assert.equal(valid.apiKey, apiKey);
  assert.deepEqual(valid.request, { mode: "single", flagKey: "new-checkout", targetingKey: undefined });
  assert.notEqual(
    validateDraft({ ...draft, flagKey: "deleted-flag", apiKey }).errors.flagKey,
    undefined,
  );
  assert.notEqual(validateDraft({ ...draft, flagKey: null, apiKey }).errors.flagKey, undefined);
  const batch = validateDraft({ ...draft, mode: "batch", flagKey: null, apiKey });
  assert.deepEqual(batch.errors, {});
  assert.deepEqual(batch.request, { mode: "batch", targetingKey: undefined });
});

test("results are parsed only when they match the documented response shape", () => {
  assert.deepEqual(parseResult({ mode: "single", flagKey: "a" }, { key: "a", enabled: false }), {
    mode: "single",
    key: "a",
    enabled: false,
  });
  assert.equal(parseResult({ mode: "single", flagKey: "a" }, { key: "b", enabled: true }), undefined);
  assert.equal(parseResult({ mode: "single", flagKey: "a" }, { key: "a", enabled: "yes" }), undefined);
  assert.deepEqual(parseResult({ mode: "batch" }, { flags: {} }), { mode: "batch", flags: {} });
  assert.equal(parseResult({ mode: "batch" }, { error: "nope" }), undefined);
});

test("batch summaries and filters use the response contents only", () => {
  const flags = { beta: true, alpha: false, gamma: true };
  assert.deepEqual(summarize(flags), { total: 3, enabled: 2, disabled: 1 });
  assert.deepEqual(summarize({}), { total: 0, enabled: 0, disabled: 0 });
  assert.deepEqual(
    filterFlags(flags, "", "all").map(([name]) => name),
    ["alpha", "beta", "gamma"],
  );
  assert.deepEqual(
    filterFlags(flags, "A", "true").map(([name]) => name),
    ["beta", "gamma"],
  );
  assert.deepEqual(filterFlags(flags, "eta", "false"), []);
});

test("failure guidance does not claim the key is expired or revoked", () => {
  const text = guidanceFor({ kind: "http", status: 401, message: "Authentication required" });
  assert.match(text, /same response/);
  assert.doesNotMatch(text, /is (expired|revoked)\b/);
  assert.match(guidanceFor({ kind: "timeout", message: "" }), /never retried/);
});

test("code examples contain placeholders and escape values safely", () => {
  const url = buildEvaluationUrl(base, { mode: "single", flagKey: "a", targetingKey: "o'hara" });
  const curl = curlExample(url);
  assert.ok(curl.includes("YOUR_API_KEY"));
  assert.ok(curl.includes(shellQuote(url)));
  assert.ok(!curl.includes(apiKey));
  assert.equal(shellQuote("it's"), "'it'\\''s'");
  const snippet = fetchExample(url);
  assert.ok(snippet.includes("process.env.TOGGLEHUB_API_KEY"));
  assert.ok(!snippet.includes(apiKey));
  assert.ok(fetchExample(buildEvaluationUrl(base, { mode: "batch", targetingKey: 'x"y' })).includes("x%22y"));
});

test("generated test identifiers are sample values with a fixed shape", () => {
  const id = generateTestId();
  assert.match(id, /^test-user-[0-9a-f]{12}$/);
  assert.notEqual(generateTestId(), id);
});

test("prefix hints distinguish selected, other-environment, unlisted, and unverifiable keys", () => {
  const groups = [
    { environmentId: "dev", keys: [key({ environmentId: "dev", id: "mine" })] },
    { environmentId: "prod", keys: [key({ environmentId: "prod", id: "theirs" })] },
  ];
  assert.equal(matchKeyPrefix("", "dev", groups, false, true).status, "empty");
  assert.equal(matchKeyPrefix("th_short", "dev", groups, false, true).status, "incomplete");
  assert.equal(matchKeyPrefix(apiKey, "dev", groups, true, false).status, "loading");
  assert.equal(matchKeyPrefix(apiKey, "dev", groups, false, true).status, "selected");
  assert.equal(matchKeyPrefix(apiKey, "dev", [groups[1]], false, true).status, "other");
  const unlisted = "th_" + "B".repeat(43);
  assert.equal(matchKeyPrefix(unlisted, "dev", groups, false, true).status, "unlisted");
  assert.equal(matchKeyPrefix(unlisted, "dev", groups, false, false).status, "unverifiable");
});

test("evaluation outcomes never expose the credential, even on transport failures", async () => {
  process.env.NEXT_PUBLIC_API_URL = base;
  const { evaluationClient, sendEvaluation } = await import("../features/evaluation/api");
  const adapter = evaluationClient.defaults.adapter;
  const request = { mode: "single" as const, flagKey: "new-checkout", targetingKey: "user-1" };
  const url = buildEvaluationUrl(base, request);
  const signal = () => new AbortController().signal;
  const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
    const response = { data, status, statusText: "", headers: {}, config } as unknown as AxiosResponse;
    if (status >= 400) throw new AxiosError("failed", "ERR_BAD_RESPONSE", config, {}, response);
    return response;
  };
  try {
    let header: unknown;
    let authorization: unknown;
    let credentials: unknown;
    evaluationClient.defaults.adapter = async (config) => {
      header = config.headers.get("X-API-Key");
      authorization = config.headers.get("Authorization");
      credentials = config.withCredentials;
      assert.equal(config.url, url);
      return respond(config, 200, { key: "new-checkout", enabled: true });
    };
    const ok = await sendEvaluation(request, apiKey, signal());
    assert.equal(header, apiKey);
    assert.equal(authorization, undefined);
    assert.ok(!credentials);
    assert.deepEqual(ok.result, { mode: "single", key: "new-checkout", enabled: true });
    assert.equal(ok.httpStatus, 200);
    assert.equal(typeof ok.durationMs, "number");

    evaluationClient.defaults.adapter = async (config) =>
      respond(config, 401, { error: "Authentication required" });
    const unauthorized = await sendEvaluation(request, apiKey, signal());
    assert.equal(unauthorized.failure?.kind, "http");
    assert.equal(unauthorized.failure?.status, 401);
    assert.equal(unauthorized.failure?.message, "Authentication required");
    assert.ok(!JSON.stringify(unauthorized).includes(apiKey));

    evaluationClient.defaults.adapter = async (config) => {
      throw new AxiosError("Network Error", "ERR_NETWORK", config, {});
    };
    const network = await sendEvaluation(request, apiKey, signal());
    assert.equal(network.failure?.kind, "network");
    assert.ok(!JSON.stringify(network).includes(apiKey));

    evaluationClient.defaults.adapter = async (config) => {
      throw new AxiosError("timeout", "ECONNABORTED", config, {});
    };
    const timeout = await sendEvaluation(request, apiKey, signal());
    assert.equal(timeout.failure?.kind, "timeout");

    evaluationClient.defaults.adapter = async (config) =>
      respond(config, 200, { key: "other", enabled: true });
    const invalid = await sendEvaluation(request, apiKey, signal());
    assert.equal(invalid.failure?.kind, "invalid-response");

    const controller = new AbortController();
    evaluationClient.defaults.adapter = async (config) => {
      controller.abort();
      throw new CanceledError(undefined, config);
    };
    await assert.rejects(sendEvaluation(request, apiKey, controller.signal), (error: unknown) =>
      axios.isCancel(error),
    );
  } finally {
    evaluationClient.defaults.adapter = adapter;
  }
});
