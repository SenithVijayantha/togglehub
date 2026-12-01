import assert from "node:assert/strict";
import test from "node:test";
import type { AxiosRequestConfig } from "axios";
import {
  projectForm,
  changes,
  projectKeys,
  validId,
} from "../features/projects/model";

const project = {
  id: "203d0531-c8bb-4253-be41-bce6af2aee09",
  name: "Commerce",
  description: "Checkout flags",
  key: "commerce",
  createdAt: "",
  updatedAt: "",
};

test("project form applies server field limits after trimming", () => {
  assert.deepEqual(
    projectForm.parse({ name: " Commerce ", description: "  " }),
    { name: "Commerce", description: "" },
  );
  for (const name of ["  ", "a".repeat(101)])
    assert.equal(
      projectForm.safeParse({ name, description: "" }).success,
      false,
    );
  assert.equal(
    projectForm.safeParse({ name: "Valid", description: "x".repeat(5001) })
      .success,
    false,
  );
});

test("project API matches paginated reads, write payloads and empty deletes", async () => {
  process.env.NEXT_PUBLIC_API_URL = "http://localhost:3000/api/v1";
  const { apiClient } = await import("../lib/api-client");
  const { projectsApi } = await import("../features/projects/api");
  const requests: AxiosRequestConfig[] = [];
  const detail = { ...project, environments: [] };
  const adapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    requests.push(config);
    const list = config.method === "get" && config.url === "/projects";
    return {
      data: list ? { projects: [project] } : { project: detail },
      status: config.method === "delete" ? 204 : 200,
      statusText: "",
      headers: {},
      config,
    };
  };
  try {
    const signal = new AbortController().signal;
    assert.deepEqual(await projectsApi.list(2, 12, signal), [project]);
    assert.deepEqual(requests[0].params, { page: 2, limit: 12 });
    assert.equal(requests[0].signal, signal);
    assert.deepEqual(await projectsApi.detail(project.id, signal), detail);
    assert.deepEqual(await projectsApi.create({ name: project.name }), detail);
    await projectsApi.update(project.id, { description: null });
    assert.equal(await projectsApi.remove(project.id), undefined);
    const path = "/projects/" + project.id;
    assert.deepEqual(
      requests.map((r) => [r.method, r.url]),
      [
        ["get", "/projects"],
        ["get", path],
        ["post", "/projects"],
        ["patch", path],
        ["delete", path],
      ],
    );
    assert.deepEqual(JSON.parse(requests[3].data), { description: null });
  } finally {
    apiClient.defaults.adapter = adapter;
  }
});
test("edits send only changed writable fields and clear descriptions explicitly", () => {
  assert.deepEqual(changes(project, project), {});
  assert.deepEqual(changes({ ...project, description: "" }, project), {
    description: null,
  });
  assert.deepEqual(changes({ ...project, name: "New" }, project), {
    name: "New",
  });
});
test("workspace and pagination cache keys isolate request parameters", () => {
  assert.ok(validId(project.id));
  assert.equal(validId("../projects"), false);
  assert.notDeepEqual(projectKeys.list(1, 12), projectKeys.list(2, 12));
  assert.notDeepEqual(projectKeys.list(1, 12), projectKeys.list(1, 24));
  assert.deepEqual(
    projectKeys.detail(project.id).slice(0, -1),
    projectKeys.scope(project.id),
  );
});
