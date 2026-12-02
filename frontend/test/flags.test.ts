import assert from "node:assert/strict";
import test from "node:test";
import {
  configurationFor,
  flagForm,
  flagKeys,
  percentage,
  replaceConfiguration,
} from "../features/flags/model";
const config = {
  id: "c",
  flagId: "f",
  projectId: "p",
  environmentId: "dev",
  enabled: false,
  rolloutPercentage: 25,
  createdAt: "",
  updatedAt: "",
};
const prod = { ...config, id: "c2", environmentId: "prod" };
const flag = {
  id: "f",
  projectId: "p",
  name: "Checkout",
  key: "new_checkout",
  description: null,
  createdAt: "",
  updatedAt: "",
  configurations: [config, prod],
};
test("rolling back one optimistic toggle preserves concurrent changes in another environment", () => {
  const optimistic = replaceConfiguration(flag, { ...config, enabled: true });
  const concurrent = replaceConfiguration(optimistic, {
    ...prod,
    enabled: true,
  });
  const restored = replaceConfiguration(concurrent, config);
  assert.deepEqual(configurationFor(restored, "dev"), config);
  assert.equal(configurationFor(restored, "prod")?.enabled, true);
  assert.equal(configurationFor(restored, "unknown"), undefined);
  assert.equal(
    replaceConfiguration(flag, { ...config, projectId: "other" }),
    flag,
  );
  assert.notDeepEqual(flagKeys.config(config), flagKeys.config(prod));
});
test("rollouts require integer percentages and flag keys accept groups separated by underscores", () => {
  for (const raw of ["", "  ", "NaN", "10.5", "-1", "101"])
    assert.equal(percentage(raw), null);
  for (const n of [0, 10, 25, 50, 75, 100])
    assert.equal(percentage(String(n)), n);
  assert.ok(flagForm.safeParse({ ...flag, description: "" }).success);
  assert.equal(
    flagForm.safeParse({ ...flag, key: "a__b", description: "" }).success,
    false,
  );
});
test("configuration writes send only the intended field to the captured flag and environment", async () => {
  process.env.NEXT_PUBLIC_API_URL = "http://localhost:3000/api/v1";
  const { apiClient } = await import("../lib/api-client");
  const { flagsApi } = await import("../features/flags/api");
  const adapter = apiClient.defaults.adapter;
  const bodies: unknown[] = [];
  apiClient.defaults.adapter = async (req) => {
    assert.equal(req.url, "/flags/f/environments/dev");
    bodies.push(JSON.parse(req.data));
    return {
      config: req,
      status: 200,
      statusText: "OK",
      headers: {},
      data: { configuration: config },
    };
  };
  try {
    assert.deepEqual(
      await flagsApi.configure(config, { enabled: true }),
      config,
    );
    await flagsApi.configure(config, { rolloutPercentage: 0 });
    assert.deepEqual(bodies, [{ enabled: true }, { rolloutPercentage: 0 }]);
  } finally {
    apiClient.defaults.adapter = adapter;
  }
});
