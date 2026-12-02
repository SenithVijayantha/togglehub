import assert from "node:assert/strict";
import test from "node:test";
import {
  keyForm,
  listKey,
  scopedMetadata,
  statusOf,
} from "../features/api-keys/model";

const scope = { projectId: "project", environmentId: "dev" };
const row = {
  id: "id",
  environmentId: "dev",
  name: "Worker",
  keyPrefix: "test-prefix",
  createdAt: "2026-01-01",
  expiresAt: null,
  revokedAt: null,
};

test("listing admits only display metadata from the requested environment", () => {
  assert.deepEqual(
    scopedMetadata(
      { ...row, key: "placeholder", keyHash: "placeholder" },
      scope,
    ),
    row,
  );
  assert.throws(() => scopedMetadata(row, { ...scope, environmentId: "prod" }));
  const key = listKey(scope, 1, 12);
  assert.notDeepEqual(key, listKey({ ...scope, projectId: "other" }, 1, 12));
  assert.notDeepEqual(key, listKey({ ...scope, environmentId: "prod" }, 1, 12));
  assert.notDeepEqual(key, listKey(scope, 2, 12));
});
test("expiration includes the boundary and revocation takes precedence", () => {
  const expiresAt = "2026-04-01T00:00:00Z";
  assert.equal(statusOf(row), "Active");
  assert.equal(
    statusOf({ ...row, expiresAt }, Date.parse(expiresAt) - 1),
    "Active",
  );
  assert.equal(
    statusOf({ ...row, expiresAt }, Date.parse(expiresAt)),
    "Expired",
  );
  assert.equal(
    statusOf({ ...row, expiresAt, revokedAt: expiresAt }),
    "Revoked",
  );
  assert.equal(keyForm.safeParse({ name: "  " }).success, false);
  assert.equal(keyForm.safeParse({ name: "x".repeat(101) }).success, false);
});
test("management operations use the captured scope and send only the name on creation", async () => {
  process.env.NEXT_PUBLIC_API_URL = "http://localhost:3000/api/v1";
  const { keysApi } = await import("../features/api-keys/api");
  const { apiClient } = await import("../lib/api-client");
  const adapter = apiClient.defaults.adapter;
  const path = "/projects/project/environments/dev/api-keys";
  apiClient.defaults.adapter = async (req) => {
    assert.equal(req.url, req.method === "delete" ? "/api-keys/id" : path);
    if (req.method === "post")
      assert.deepEqual(JSON.parse(req.data), { name: "Worker" });
    if (req.method === "get")
      assert.deepEqual(req.params, { page: 2, limit: 12 });
    return {
      config: req,
      status: 200,
      statusText: "OK",
      headers: {},
      data:
        req.method === "get"
          ? { apiKeys: [row] }
          : { apiKey: row, key: "placeholder" },
    };
  };
  try {
    assert.equal((await keysApi.create(scope, "Worker")).key, "placeholder");
    assert.deepEqual(await keysApi.list(scope, 2, 12), [row]);
    await keysApi.revoke("id");
  } finally {
    apiClient.defaults.adapter = adapter;
  }
});
