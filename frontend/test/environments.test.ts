import assert from "node:assert/strict";
import test from "node:test";
import {
  environmentForm,
  environmentKind,
  selectedId,
  suggestKey,
} from "../features/environments/model";

const env = {
  id: "a",
  projectId: "one",
  name: "Preview",
  key: "preview",
  description: null,
  createdAt: "",
  updatedAt: "",
};
test("a shared selection wins, then the remembered project selection, then the first remaining environment", () => {
  const list = [
    env,
    { ...env, id: "b" },
    { ...env, projectId: "two", id: "c" },
  ];
  assert.equal(selectedId(list, "one", "b", "a"), "b");
  assert.equal(selectedId(list, "one", null, "b"), "b");
  assert.equal(selectedId(list, "one", "c", "b"), "b");
  assert.equal(selectedId(list.slice(1), "one", "a", "a"), "b");
  assert.equal(selectedId(list, "two", "b", "a"), "c");
  assert.equal(selectedId([], "one", "a", "a"), "");
});

test("key suggestions and field limits follow the service contract", () => {
  assert.equal(suggestKey("  Dév / Preview! "), "dev-preview");
  assert.equal(suggestKey("東京"), "");
  assert.equal(environmentKind("prod"), "production");
  assert.equal(environmentKind("prod-preview"), "custom");
  for (const key of ["", "a--b", "Upper", "x".repeat(101)]) {
    assert.equal(
      environmentForm.safeParse({ ...env, description: "", key }).success,
      false,
    );
  }
});

test("authenticated environment API sends project-scoped requests and reads each response envelope", async () => {
  process.env.NEXT_PUBLIC_API_URL = "http://localhost:3000/api/v1";
  const { apiClient } = await import("../lib/api-client");
  const { environmentsApi } = await import("../features/environments/api");
  const adapter = apiClient.defaults.adapter;
  const requests: string[] = [];
  const collection = "/projects/one/environments";
  apiClient.defaults.adapter = async (config) => {
    requests.push(config.method + " " + config.url);
    return {
      data:
        config.method === "get" && config.url === collection
          ? { environments: [env] }
          : { environment: env },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
  try {
    const signal = new AbortController().signal;
    assert.deepEqual(await environmentsApi.list("one", signal), [env]);
    assert.deepEqual(await environmentsApi.detail("one", "a", signal), env);
    assert.deepEqual(
      await environmentsApi.create("one", {
        name: env.name,
        key: env.key,
        description: null,
      }),
      env,
    );
    assert.deepEqual(
      await environmentsApi.update("one", "a", { description: null }),
      env,
    );
    await environmentsApi.remove("one", "a");
    assert.deepEqual(requests, [
      "get " + collection,
      "get " + collection + "/a",
      "post " + collection,
      "patch " + collection + "/a",
      "delete " + collection + "/a",
    ]);
  } finally {
    apiClient.defaults.adapter = adapter;
  }
});
