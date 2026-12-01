import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { flagParams } from "../src/modules/evaluation/evaluation.validation";
import { calculateBucket } from "../src/modules/evaluation/rollout";
import { historyQuery } from "../src/modules/evaluation-history/evaluation-history.validation";
import express from "express";
import type { Express } from "express";
import pg from "pg";
import request from "supertest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  apiKeyFormat,
  generateApiKey,
  hashApiKey,
} from "../src/modules/api-keys/api-keys.crypto";

it("generates independent 32-byte credentials and hashes the entire prefixed key", () => {
  const { key, keyPrefix, keyHash } = generateApiKey();
  expect(key).toMatch(apiKeyFormat);
  expect(Buffer.from(key.slice(3), "base64url")).toHaveLength(32);
  expect(key.startsWith(keyPrefix)).toBe(true);
  expect(keyHash).toBe(createHash("sha256").update(key).digest("hex"));
  expect(hashApiKey(keyPrefix)).not.toBe(keyHash);
  expect(generateApiKey().key).not.toBe(key);
});

it("validates evaluation keys with the same syntax and length as managed flags", () => {
  expect(flagParams.parse({ flagKey: "a_b-1" })).toEqual({ flagKey: "a_b-1" });
  for (const flagKey of ["", "Bad", "a--b", "x".repeat(101)]) {
    expect(flagParams.safeParse({ flagKey }).success).toBe(false);
  }
});

it("validates history pagination, booleans, identifiers and half-open time ranges", () => {
  expect(
    historyQuery.parse({
      from: "2026-12-01T09:00:00.000001+01:00",
      to: "2026-12-01T08:00:00.000002Z",
    }).from,
  ).toBe("2026-12-01T08:00:00.000001Z");
  expect(historyQuery.parse({ result: "false" })).toMatchObject({
    result: false,
    page: 1,
    limit: 50,
  });
  for (const query of [
    { page: "0" },
    { limit: "101" },
    { environmentId: "bad" },
    { flagId: "bad" },
    { result: "0" },
    { from: "2026-12-01T08:00:00" },
    { to: "tomorrow" },
    { extra: "1" },
    { from: "2026-12-01T08:00:00Z", to: "2026-12-01T09:00:00+01:00" },
  ]) {
    expect(historyQuery.safeParse(query).success).toBe(false);
  }
});

const adminUrl = process.env.AUTH_TEST_DATABASE_URL;
const base = "/api/v1/projects";

describe.skipIf(!adminUrl)("project management with PostgreSQL", () => {
  const name = "togglehub_project_test_" + randomUUID().replaceAll("-", "");
  const admin = new pg.Client({ connectionString: adminUrl });
  let created = false;
  let pool: pg.Pool;
  let appPool: pg.Pool;
  let app: Express;
  let owner: string;
  let other: string;

  async function authenticate(email: string) {
    const credentials = { email, password: "only a test password" };
    await request(app)
      .post("/api/v1/auth/register")
      .send({ ...credentials, name: "Tester" })
      .expect(201);
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send(credentials)
      .expect(200);
    return "Bearer " + login.body.accessToken;
  }

  beforeAll(async () => {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${name}"`);
    created = true;
    const url = new URL(adminUrl!);
    url.pathname = "/" + name;
    pool = new pg.Pool({ connectionString: url.href });
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    vi.stubEnv("DATABASE_URL", url.href);
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("JWT_SECRET", "isolated-project-management-test-secret");
    vi.stubEnv("JWT_EXPIRES_IN", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    app = require("../dist/app").default;
    appPool = require("../dist/db").db.$client;
    const database = await appPool.query<{ name: string }>(
      "select current_database() as name",
    );
    expect(database.rows[0].name).toBe(name);
    owner = await authenticate("owner@example.test");
    other = await authenticate("other@example.test");
  }, 20000);

  afterAll(async () => {
    try {
      await Promise.all([pool?.end(), appPool?.end()]);
      if (created) await admin.query(`DROP DATABASE "${name}"`);
    } finally {
      await admin.end();
      vi.unstubAllEnvs();
    }
  });

  async function createProject(token: string) {
    const response = await request(app)
      .post(base)
      .set("Authorization", token)
      .send({ name: "Checkout" })
      .expect(201);
    return response.body.project;
  }

  describe("environment API keys", () => {
    const collection = (projectId: string, environmentId: string) =>
      base + "/" + projectId + "/environments/" + environmentId + "/api-keys";

    it("stores a digest, authenticates within the environment and preserves the first revocation", async () => {
      const project = await createProject(owner);
      const environmentId = project.environments[0].id;
      const path = collection(project.id, environmentId);
      const create = (name: string) =>
        request(app)
          .post(path)
          .set("Authorization", owner)
          .send({ name })
          .expect(201);
      const first = await create(" Production ");
      const { key, apiKey } = first.body;
      expect(first.headers["cache-control"]).toBe("no-store");
      expect(key).toMatch(/^th_[A-Za-z0-9_-]{43}$/);
      expect(apiKey).toEqual({
        id: expect.any(String),
        name: "Production",
        keyPrefix: key.slice(0, 11),
        environmentId,
        createdAt: expect.any(String),
        revokedAt: null,
        expiresAt: null,
      });
      const stored = (
        await pool.query("select * from api_keys where id=$1", [apiKey.id])
      ).rows[0];
      expect(stored.key_hash).toBe(
        createHash("sha256").update(key).digest("hex"),
      );
      expect(JSON.stringify(stored)).not.toContain(key);
      const second = await create("Worker");
      expect(second.body.key).not.toBe(key);
      await request(app)
        .get(path + "?limit=1&page=2")
        .set("Authorization", owner)
        .expect(200, { apiKeys: [second.body.apiKey] });
      await request(app).get(path).set("X-API-Key", key).expect(401);

      const auth = express();
      const {
        requireApiKeyAuthentication,
      } = require("../dist/modules/api-keys/api-keys.middleware");
      auth.post("/", express.json(), requireApiKeyAuthentication, (req, res) =>
        res.json(req.apiKeyAuth),
      );
      await request(auth)
        .post("/")
        .set("X-API-Key", key)
        .send({ projectId: randomUUID() })
        .expect(200, {
          apiKeyId: apiKey.id,
          projectId: project.id,
          environmentId,
        });
      const denied = { error: "Authentication required" };
      await request(auth)
        .post("/")
        .query({ key })
        .send({ key })
        .set("Authorization", owner)
        .expect(401, denied);
      for (const header of [
        "bad",
        "th_" + "A".repeat(43),
        [key, key],
        key + "," + key,
      ]) {
        await request(auth)
          .post("/")
          .set({ "X-API-Key": header })
          .expect(401, denied);
      }
      const item = "/api/v1/api-keys/" + apiKey.id;
      await request(app).delete(item).set("Authorization", other).expect(404);
      await request(app).delete(item).expect(401);
      const revoke = () =>
        request(app).delete(item).set("Authorization", owner).expect(204);
      await Promise.all([revoke(), revoke()]);
      await request(auth).post("/").set("X-API-Key", key).expect(401, denied);
      const list = () =>
        request(app).get(path).set("Authorization", owner).expect(200);
      const revoked = (await list()).body.apiKeys[0];
      expect(revoked).toEqual({ ...apiKey, revokedAt: expect.any(String) });
      await revoke();
      expect((await list()).body.apiKeys[0]).toEqual(revoked);
      await pool.query("update api_keys set expires_at=now() where id=$1", [
        second.body.apiKey.id,
      ]);
      await request(auth)
        .post("/")
        .set("X-API-Key", second.body.key)
        .expect(401, denied);
    });

    it("validates inputs and scopes collection access to the owner, project and environment", async () => {
      const project = await createProject(owner);
      const another = await createProject(owner);
      const environmentId = project.environments[0].id;
      const path = collection(project.id, environmentId);
      for (const [url, token, status] of [
        [path, "", 401],
        [path, other, 404],
        [collection(another.id, environmentId), owner, 404],
        [collection("invalid", environmentId), owner, 400],
        [collection(project.id, "invalid"), owner, 400],
      ] as const) {
        await request(app)
          .post(url)
          .set("Authorization", token)
          .send({ name: "test" })
          .expect(status);
        await request(app).get(url).set("Authorization", token).expect(status);
      }
      for (const input of [
        {},
        { name: "  " },
        { name: "a".repeat(101) },
        { name: "API", keyHash: "extra" },
      ]) {
        await request(app)
          .post(path)
          .set("Authorization", owner)
          .send(input)
          .expect(400);
      }
      await request(app)
        .get(path + "?limit=0")
        .set("Authorization", owner)
        .expect(400);
      await request(app)
        .get(path)
        .set("Authorization", owner)
        .expect(200, { apiKeys: [] });
      await request(app)
        .delete("/api/v1/api-keys/" + randomUUID())
        .set("Authorization", owner)
        .expect(404);
    });
  });

  describe("feature flag management", () => {
    const input = {
      key: "new-checkout",
      name: "New Checkout",
      description: "Checkout preview",
    };
    const collection = (id: string) => base + "/" + id + "/flags";
    const item = (id: string) => "/api/v1/flags/" + id;
    const createFlag = (projectId: string, key = input.key) =>
      request(app)
        .post(collection(projectId))
        .set("Authorization", owner)
        .send({ ...input, key });

    describe("evaluation API", () => {
      it("documents both evaluation operations with environment key authentication", () => {
        const {
          generateDocument,
        }: typeof import("../src/openapi/document") = require("../dist/openapi/document");
        const document = generateDocument();
        expect(
          document.paths["/projects/{projectId}/evaluations"]?.get?.security,
        ).toEqual([{ bearerAuth: [] }]);
        for (const path of ["/evaluate", "/evaluate/{flagKey}"]) {
          const operation = document.paths[path]?.get;
          expect(operation?.security).toEqual([{ apiKeyAuth: [] }]);
          expect(operation?.responses).toHaveProperty("401");
          expect(operation?.responses).toHaveProperty("500");
        }
        expect(document.components?.securitySchemes?.apiKeyAuth).toMatchObject({
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
        });
      });

      const path = "/api/v1/evaluate";
      const single = path + "/new-checkout";
      const evaluate = (url: string, key: string) =>
        request(app)
          .get(url)
          .set("X-API-Key", key)
          .expect("Cache-Control", "no-store");

      async function issue(projectId: string, environmentId: string) {
        const response = await request(app)
          .post(`${base}/${projectId}/environments/${environmentId}/api-keys`)
          .set("Authorization", owner)
          .send({ name: "Evaluation client" })
          .expect(201);
        return {
          key: String(response.body.key),
          id: String(response.body.apiKey.id),
        };
      }

      it("pages and filters stored evaluations across configuration changes and deletions", async () => {
        const project = await createProject(owner);
        const env = project.environments[0];
        const api = await issue(project.id, env.id);
        const url = base + "/" + project.id + "/evaluations";
        const read = () => request(app).get(url).set("Authorization", owner);
        const empty = {
          data: [],
          pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
        };
        await evaluate(path, api.key).expect(200, { flags: {} });
        await read().expect(200, empty);
        const flag = (await createFlag(project.id).expect(201)).body.flag;
        await createFlag(project.id, "secondary").expect(201);
        const update = (enabled: boolean) =>
          request(app)
            .patch(item(flag.id) + "/environments/" + env.id)
            .set("Authorization", owner)
            .send({ enabled })
            .expect(200);
        await update(true);
        await evaluate(single, api.key).expect(200, {
          key: flag.key,
          enabled: true,
        });
        await update(false);
        await evaluate(single, api.key).expect(200, {
          key: flag.key,
          enabled: false,
        });
        await evaluate(single, api.key).expect(200);
        await update(true);
        const { db }: typeof import("../src/db") = require("../dist/db");
        const write = vi.spyOn(db, "execute");
        try {
          await evaluate(path, api.key).expect(200, {
            flags: { "new-checkout": true, secondary: false },
          });
          expect(write).toHaveBeenCalledTimes(1);
        } finally {
          write.mockRestore();
        }
        const page = (await read().expect(200)).body;
        expect(page.pagination).toEqual({
          page: 1,
          limit: 50,
          total: 5,
          totalPages: 1,
        });
        const [a, b, disabled, repeated, first] = page.data;
        expect(a.evaluatedAt).toBe(b.evaluatedAt);
        expect(a.id > b.id).toBe(true);
        expect([a.result, b.result].sort()).toEqual([false, true]);
        expect(disabled.result).toBe(false);
        expect(repeated.result).toBe(false);
        expect(first).toEqual({
          id: expect.any(String),
          flagId: flag.id,
          flagKey: flag.key,
          apiKeyId: api.id,
          apiKeyName: "Evaluation client",
          environmentId: env.id,
          environmentKey: env.key,
          environmentName: env.name,
          result: true,
          reason: "FLAG_ENABLED",
          rolloutPercentage: 100,
          evaluatedAt: expect.any(String),
        });
        expect(Date.parse(first.evaluatedAt)).toBeLessThan(
          Date.parse(a.evaluatedAt),
        );
        const filtered = await read()
          .query({
            environmentId: env.id,
            flagId: flag.id,
            result: "false",
            from: first.evaluatedAt,
            to: a.evaluatedAt,
            limit: "1",
            page: "2",
          })
          .expect(200);
        expect(filtered.body).toEqual({
          data: [repeated],
          pagination: { page: 2, limit: 1, total: 2, totalPages: 2 },
        });
        expect(
          (
            await read()
              .query({ from: a.evaluatedAt, result: "true" })
              .expect(200)
          ).body.data,
        ).toHaveLength(1);
        expect((await read().query({ page: 20 }).expect(200)).body).toEqual({
          data: [],
          pagination: { page: 20, limit: 50, total: 5, totalPages: 1 },
        });
        const foreign = await createProject(owner);
        const foreignFlag = (await createFlag(foreign.id).expect(201)).body
          .flag;
        const foreignKey = await issue(foreign.id, foreign.environments[0].id);
        await evaluate(single, foreignKey.key).expect(200);
        await read().query({ flagId: foreignFlag.id }).expect(200, empty);
        await read()
          .query({ environmentId: foreign.environments[0].id })
          .expect(200, empty);
        await read().query({ limit: 101 }).expect(400);
        await request(app).get(url).expect(401);
        await request(app).get(url).set("X-API-Key", api.key).expect(401);
        await request(app).get(url).set("Authorization", other).expect(404);
        await request(app)
          .get(base + "/" + randomUUID() + "/evaluations")
          .set("Authorization", owner)
          .expect(404);
        await request(app)
          .delete("/api/v1/api-keys/" + api.id)
          .set("Authorization", owner)
          .expect(204);
        await evaluate(single, api.key).expect(401);
        await request(app)
          .patch(base + "/" + project.id + "/environments/" + env.id)
          .set("Authorization", owner)
          .send({ name: "Renamed" })
          .expect(200);
        await request(app)
          .delete(item(flag.id))
          .set("Authorization", owner)
          .expect(204);
        const retained = (
          await read().query({ environmentId: env.id }).expect(200)
        ).body;
        expect(retained.pagination.total).toBe(5);
        expect(retained.data[4]).toEqual({
          ...first,
          flagId: null,
          environmentName: "Renamed",
        });
      });

      it("logs an insert failure and still returns the evaluation", async () => {
        const project = await createProject(owner);
        const api = await issue(project.id, project.environments[0].id);
        await createFlag(project.id).expect(201);
        const {
          logger,
        }: typeof import("../src/logger") = require("../dist/logger");
        const warn = vi.spyOn(logger, "warn");
        await pool.query(
          "alter table evaluation_logs add constraint history_failure check (false) not valid",
        );
        try {
          await evaluate(single, api.key).expect(200, {
            key: "new-checkout",
            enabled: false,
          });
          expect(warn).toHaveBeenCalledWith(
            {
              projectId: project.id,
              environmentId: project.environments[0].id,
              eventCount: 1,
            },
            "Failed to record evaluation history",
          );
        } finally {
          warn.mockRestore();
          await pool.query(
            "alter table evaluation_logs drop constraint history_failure",
          );
        }
        expect(
          (
            await pool.query(
              "select id from evaluation_logs where project_id=$1",
              [project.id],
            )
          ).rowCount,
        ).toBe(0);
      });

      it("applies stable per-environment rollouts to single and bulk reads and snapshots the decision", async () => {
        const project = await createProject(owner);
        const [dev, prod] = project.environments;
        const devKey = await issue(project.id, dev.id);
        const prodKey = await issue(project.id, prod.id);
        const flag = (await createFlag(project.id).expect(201)).body.flag;
        const configPath = (environmentId: string) => item(flag.id) + "/environments/" + environmentId;
        const patch = (environmentId: string, changes: object) => request(app)
          .patch(configPath(environmentId)).set("Authorization", owner).send(changes);
        for (const invalid of [-1, 101, 2.5, "25", true, null]) {
          await patch(dev.id, { rolloutPercentage: invalid }).expect(400);
        }
        await expect(pool.query("update flag_configurations set rollout_percentage=101 where flag_id=$1",
          [flag.id])).rejects.toMatchObject({ code: "23514" });
        await request(app).patch(configPath(dev.id)).set("Authorization", other)
          .send({ rolloutPercentage: 25 }).expect(404);
        await patch(dev.id, { enabled: true, rolloutPercentage: 50 }).expect(200);
        const full = await patch(prod.id, { enabled: true }).expect(200);
        expect(full.body.configuration.rolloutPercentage).toBe(100);
        await evaluate(single, prodKey.key).expect(200, { key: flag.key, enabled: true });
        await evaluate(single, devKey.key).expect(200, { key: flag.key, enabled: false });
        for (const url of [single, path]) {
          for (const invalid of ["", "   ", "x".repeat(257), ["one", "two"]]) {
            await evaluate(url, devKey.key).query({ targetingKey: invalid }).expect(400);
          }
        }
        const subjects = Array.from({ length: 100 }, (_, i) => "visitor-" + i);
        for (const enabled of [true, false]) {
          const targetingKey = subjects.find(subject => (calculateBucket(flag.id, subject) < 50) === enabled);
          expect(targetingKey).toBeDefined();
          await evaluate(single, devKey.key).query({ targetingKey }).expect(200, { key: flag.key, enabled });
          await evaluate(path, devKey.key).query({ targetingKey }).expect(200, { flags: { [flag.key]: enabled } });
        }
        const off = await patch(dev.id, { enabled: false }).expect(200);
        expect(off.body.configuration.rolloutPercentage).toBe(50);
        const zero = await patch(dev.id, { rolloutPercentage: 0 }).expect(200);
        expect(zero.body.configuration.enabled).toBe(false);
        await patch(dev.id, { rolloutPercentage: 0 }).expect(200, zero.body);
        await evaluate(single, devKey.key).expect(200, { key: flag.key, enabled: false });
        await patch(dev.id, { enabled: true }).expect(200);
        await evaluate(single, devKey.key).expect(200, { key: flag.key, enabled: false });
        const history = await request(app).get(base + "/" + project.id + "/evaluations")
          .set("Authorization", owner).query({ environmentId: dev.id }).expect(200);
        expect(history.body.data.map((e: { reason: string; rolloutPercentage: number; result: boolean }) =>
          [e.reason, e.rolloutPercentage, e.result])).toEqual([
          ["ROLLOUT_EXCLUDED", 0, false], ["FLAG_DISABLED", 0, false],
          ["ROLLOUT_EXCLUDED", 50, false], ["ROLLOUT_EXCLUDED", 50, false],
          ["ROLLOUT_MATCH", 50, true], ["ROLLOUT_MATCH", 50, true],
          ["MISSING_TARGETING_KEY", 50, false],
        ]);
      });

      it("isolates snapshots by project and environment and reads current management state", async () => {
        const project = await createProject(owner);
        const environment = (key: string) =>
          project.environments.find(
            (entry: { key: string }) => entry.key === key,
          ).id;
        const devId = environment("development");
        const prodId = environment("production");
        const dev = await issue(project.id, devId);
        const prod = await issue(project.id, prodId);
        await evaluate(path, dev.key).expect(200, { flags: {} });

        const flag = await createFlag(project.id).expect(201);
        await createFlag(project.id, "dark-mode").expect(201);
        const enable = (id: string) =>
          request(app)
            .patch(item(flag.body.flag.id) + "/environments/" + id)
            .set("Authorization", owner)
            .send({ enabled: true })
            .expect(200);
        await enable(devId);

        const second = await createProject(owner);
        const external = await issue(second.id, second.environments[0].id);
        await createFlag(second.id).expect(201);
        await createFlag(second.id, "external-only").expect(201);
        for (const [credential, enabled] of [
          [dev, true],
          [prod, false],
        ] as const) {
          const result = await evaluate(single, credential.key).expect(200, {
            key: "new-checkout",
            enabled,
          });
          await evaluate(path, credential.key).expect(200, {
            flags: {
              "new-checkout": result.body.enabled,
              "dark-mode": false,
            },
          });
        }
        await evaluate(single, external.key).expect(200, {
          key: "new-checkout",
          enabled: false,
        });
        for (const key of ["external-only", "absent"]) {
          await evaluate(path + "/" + key, dev.key).expect(404, {
            error: "Feature flag not found",
          });
        }
        await evaluate(single, prod.key)
          .query({ projectId: second.id, environmentId: devId })
          .set("X-Environment-Id", devId)
          .send({ environmentId: devId })
          .expect(200, { key: "new-checkout", enabled: false });
        await enable(prodId);
        await evaluate(single, prod.key).expect(200, {
          key: "new-checkout",
          enabled: true,
        });
        await request(app)
          .delete("/api/v1/api-keys/" + prod.id)
          .set("Authorization", owner)
          .expect(204);
        for (const url of [single, path])
          await evaluate(url, prod.key).expect(401);
        await evaluate(single, dev.key).expect(200);
      });

      it("authenticates before validation and keeps evaluation separate from management", async () => {
        const project = await createProject(owner);
        const { key } = await issue(project.id, project.environments[0].id);
        for (const url of [path, single, path + "/Invalid!"]) {
          await request(app)
            .get(url)
            .expect("Cache-Control", "no-store")
            .expect(401);
          await request(app).get(url).set("Authorization", owner).expect(401);
          await evaluate(url, generateApiKey().key).expect(401);
        }
        await evaluate(path + "/Invalid!", key).expect(400, {
          error: "Invalid request",
          fields: ["flagKey"],
        });
        await request(app)
          .get(collection(project.id))
          .set("X-API-Key", key)
          .expect(401);
        await evaluate(single, key).expect(404);
        const repository: typeof import("../src/modules/evaluation/evaluation.repository") = require("../dist/modules/evaluation/evaluation.repository");
        const failure = vi
          .spyOn(repository, "readConfigurations")
          .mockImplementationOnce(() => {
            throw new Error("Evaluation read failed");
          });
        try {
          await evaluate(path, key).expect(500, {
            error: "Feature flag evaluation failed",
          });
        } finally {
          failure.mockRestore();
        }
        expect(
          (
            await pool.query(
              "select id from evaluation_logs where project_id=$1",
              [project.id],
            )
          ).rowCount,
        ).toBe(0);
      });

      it("fails both reads when an environment configuration is missing", async () => {
        const project = await createProject(owner);
        const environmentId = project.environments[0].id;
        const { key } = await issue(project.id, environmentId);
        const flag = await createFlag(project.id).expect(201);
        await createFlag(project.id, "healthy").expect(201);
        await pool.query(
          "delete from flag_configurations where flag_id=$1 and environment_id=$2",
          [flag.body.flag.id, environmentId],
        );
        for (const url of [path, single]) {
          await evaluate(url, key).expect(500, {
            error: "Feature flag evaluation failed",
          });
        }
        expect(
          (
            await pool.query(
              "select id from evaluation_logs where project_id=$1",
              [project.id],
            )
          ).rowCount,
        ).toBe(0);
        await evaluate(path + "/healthy", key).expect(200, {
          key: "healthy",
          enabled: false,
        });
      });
    });

    it("creates, lists and retrieves flags with ordered environment configurations", async () => {
      const project = await createProject(owner);
      const path = collection(project.id);
      await request(app)
        .get(path)
        .set("Authorization", owner)
        .expect(200, { flags: [] });
      const first = await createFlag(project.id).expect(201);
      await createFlag(project.id, "alpha_flag").expect(201);
      await createFlag(project.id).expect(409);
      const secondProject = await createProject(owner);
      await createFlag(secondProject.id).expect(201);

      const response = await request(app)
        .get(path)
        .set("Authorization", owner)
        .expect(200);
      expect(
        response.body.flags.map((flag: { key: string }) => flag.key),
      ).toEqual(["alpha_flag", input.key]);
      const detail = await request(app)
        .get(item(first.body.flag.id))
        .set("Authorization", owner)
        .expect(200);
      expect(detail.body.flag).toEqual(response.body.flags[1]);
      expect(detail.body.flag).toMatchObject({
        ...input,
        projectId: project.id,
      });
      const ids = project.environments
        .map((environment: { id: string }) => environment.id)
        .sort();
      expect(detail.body.flag.configurations).toEqual(
        ids.map((environmentId: string) =>
          expect.objectContaining({
            environmentId,
            flagId: first.body.flag.id,
            projectId: project.id,
            enabled: false,
          }),
        ),
      );
    });

    it("validates IDs and bodies and only permits metadata edits", async () => {
      const project = await createProject(owner);
      const path = collection(project.id);
      for (const body of [
        { ...input, key: "New Checkout" },
        { ...input, name: " " },
        { ...input, ownerId: project.ownerId },
      ]) {
        await request(app)
          .post(path)
          .set("Authorization", owner)
          .send(body)
          .expect(400);
      }
      await request(app)
        .get(collection("invalid"))
        .set("Authorization", owner)
        .expect(400);
      await request(app)
        .get(item("invalid"))
        .set("Authorization", owner)
        .expect(400);
      const created = (await createFlag(project.id).expect(201)).body.flag;
      const flagPath = item(created.id);
      for (const body of [
        {},
        { key: "changed" },
        { enabled: true },
        { projectId: project.id },
      ]) {
        await request(app)
          .patch(flagPath)
          .set("Authorization", owner)
          .send(body)
          .expect(400);
      }
      const result = await request(app)
        .patch(flagPath)
        .set("Authorization", owner)
        .send({ name: "Updated" })
        .expect(200);
      expect(result.body.flag).toMatchObject({
        id: created.id,
        key: input.key,
        name: "Updated",
        description: input.description,
      });
      expect(Date.parse(result.body.flag.updatedAt)).toBeGreaterThan(
        Date.parse(created.updatedAt),
      );
      const cleared = await request(app)
        .patch(flagPath)
        .set("Authorization", owner)
        .send({ description: null })
        .expect(200);
      expect(cleared.body.flag.description).toBeNull();
    });

    it("requires authentication and hides other owners' projects, flags and configurations", async () => {
      const project = await createProject(owner);
      const path = collection(project.id);
      const flag = (await createFlag(project.id).expect(201)).body.flag;
      const flagPath = item(flag.id);
      for (const [token, status] of [
        ["", 401],
        [other, 404],
      ] as const) {
        await request(app)
          .post(path)
          .set("Authorization", token)
          .send(input)
          .expect(status);
        await request(app).get(path).set("Authorization", token).expect(status);
        await request(app)
          .get(flagPath)
          .set("Authorization", token)
          .expect(status);
        await request(app)
          .patch(flagPath)
          .set("Authorization", token)
          .send({ name: "Other" })
          .expect(status);
        await request(app)
          .delete(flagPath)
          .set("Authorization", token)
          .expect(status);
        await request(app)
          .patch(flagPath + "/environments/" + project.environments[0].id)
          .set("Authorization", token)
          .send({ enabled: true })
          .expect(status);
      }
      await request(app)
        .get(item(randomUUID()))
        .set("Authorization", owner)
        .expect(404);
    });

    it("sets a boolean state idempotently and isolates projects and environments", async () => {
      const project = await createProject(owner);
      const another = await createProject(owner);
      const flag = (await createFlag(project.id).expect(201)).body.flag;
      const path = item(flag.id);
      const patch = (id: string, body: object) =>
        request(app)
          .patch(path + "/environments/" + id)
          .set("Authorization", owner)
          .send(body);
      const environmentId = project.environments[0].id;
      await patch("invalid", { enabled: true }).expect(400);
      await patch(randomUUID(), { enabled: true }).expect(404);
      await patch(another.environments[0].id, { enabled: true }).expect(404);
      for (const body of [
        {},
        { enabled: "true" },
        { enabled: false, key: "extra" },
      ]) {
        await patch(environmentId, body).expect(400);
      }
      const enabled = await patch(environmentId, { enabled: true }).expect(200);
      expect(enabled.body.configuration).toMatchObject({
        enabled: true,
        environmentId,
        flagId: flag.id,
      });
      await patch(environmentId, { enabled: true }).expect(200, enabled.body);
      const detail = await request(app)
        .get(path)
        .set("Authorization", owner)
        .expect(200);
      expect(
        detail.body.flag.configurations.filter(
          (c: { enabled: boolean }) => c.enabled,
        ),
      ).toEqual([enabled.body.configuration]);
      const disabled = await patch(environmentId, { enabled: false }).expect(
        200,
      );
      expect(disabled.body.configuration.enabled).toBe(false);
      expect(Date.parse(disabled.body.configuration.updatedAt)).toBeGreaterThan(
        Date.parse(enabled.body.configuration.updatedAt),
      );
    });

    it("deletes configurations and retains evaluation history", async () => {
      const project = await createProject(owner);
      const flag = (await createFlag(project.id).expect(201)).body.flag;
      await pool.query(
        `insert into evaluation_logs
        (project_id, configuration_id, flag_key, environment_key, enabled, reason)
        select project_id, id, $2, 'production', false, 'FLAG_DISABLED' from flag_configurations
        where flag_id = $1 and environment_id = $3`,
        [
          flag.id,
          flag.key,
          project.environments.find(
            (e: { key: string }) => e.key === "production",
          ).id,
        ],
      );
      await request(app)
        .delete(item(flag.id))
        .set("Authorization", owner)
        .expect(204);
      await request(app)
        .delete(item(flag.id))
        .set("Authorization", owner)
        .expect(404);
      expect(
        (
          await pool.query(
            "select id from flag_configurations where flag_id=$1",
            [flag.id],
          )
        ).rows,
      ).toEqual([]);
      expect(
        (
          await pool.query(
            "select configuration_id, flag_key from evaluation_logs where project_id=$1",
            [project.id],
          )
        ).rows,
      ).toEqual([{ configuration_id: null, flag_key: flag.key }]);
    });

    it("rolls back a flag when configuration initialization fails", async () => {
      const project = await createProject(owner);
      await pool.query(
        "alter table flag_configurations add constraint fail_initialization check (enabled) not valid",
      );
      try {
        await createFlag(project.id).expect(500);
        expect(
          (
            await pool.query(
              "select id from feature_flags where project_id=$1",
              [project.id],
            )
          ).rows,
        ).toEqual([]);
      } finally {
        await pool.query(
          "alter table flag_configurations drop constraint fail_initialization",
        );
      }
    });

    it("maintains one configuration per environment during concurrent creation", async () => {
      const project = await createProject(owner);
      const responses = await Promise.all([
        createFlag(project.id),
        createFlag(project.id),
        request(app)
          .post(base + "/" + project.id + "/environments")
          .set("Authorization", owner)
          .send({ name: "Preview" }),
      ]);
      expect(
        responses
          .slice(0, 2)
          .map((r) => r.status)
          .sort(),
      ).toEqual([201, 409]);
      expect(responses[2].status).toBe(201);
      const result = await request(app)
        .get(collection(project.id))
        .set("Authorization", owner)
        .expect(200);
      expect(result.body.flags).toHaveLength(1);
      const ids = [...project.environments, responses[2].body.environment]
        .map((e) => e.id)
        .sort();
      expect(result.body.flags[0].configurations).toEqual(
        ids.map((environmentId) =>
          expect.objectContaining({ environmentId, enabled: false }),
        ),
      );
    });
  });

  it("limits access to owned projects and preserves stable keys across edits", async () => {
    await request(app).get(base).expect(401);
    const project = await createProject(owner);
    const second = await createProject(other);
    expect(second.key).not.toBe(project.key);
    expect(
      project.environments.map((item: { key: string }) => item.key).sort(),
    ).toEqual(["development", "production", "staging"]);
    const path = base + "/" + project.id;
    const list = await request(app)
      .get(base + "?limit=1")
      .set("Authorization", other)
      .expect(200);
    expect(list.body.projects.map((item: { id: string }) => item.id)).toEqual([
      second.id,
    ]);
    await request(app).get(path).set("Authorization", other).expect(404);
    await request(app)
      .patch(path)
      .set("Authorization", other)
      .send({ name: "No" })
      .expect(404);
    await request(app).delete(path).set("Authorization", other).expect(404);
    await request(app)
      .post(base)
      .set("Authorization", owner)
      .send({ name: "X", ownerId: second.ownerId })
      .expect(400);
    const updated = await request(app)
      .patch(path)
      .set("Authorization", owner)
      .send({ name: "Cart", description: "Web" })
      .expect(200);
    expect(updated.body.project).toMatchObject({
      key: project.key,
      name: "Cart",
      description: "Web",
    });
    await request(app).get(path).set("Authorization", owner).expect(200);
    await request(app).delete(path).set("Authorization", owner).expect(204);
    expect(
      (
        await pool.query("select id from environments where project_id=$1", [
          project.id,
        ])
      ).rows,
    ).toHaveLength(0);
  });

  it("rolls back the project if inserting a default environment fails", async () => {
    await pool.query(
      "alter table environments add constraint fail_default check (key <> 'staging') not valid",
    );
    try {
      await request(app)
        .post(base)
        .set("Authorization", owner)
        .send({ name: "Rollback probe" })
        .expect(500);
      expect(
        (
          await pool.query(
            "select id from projects where name='Rollback probe'",
          )
        ).rows,
      ).toHaveLength(0);
    } finally {
      await pool.query("alter table environments drop constraint fail_default");
    }
  });

  it("scopes environment CRUD and uniqueness to the parent project", async () => {
    const first = await createProject(owner);
    const second = await createProject(owner);
    const path = base + "/" + first.id + "/environments";
    const another = base + "/" + second.id + "/environments";
    const input = { name: "QA West", description: "Preview" };
    const result = await request(app)
      .post(path)
      .set("Authorization", owner)
      .send(input)
      .expect(201);
    const environment = result.body.environment;
    expect(environment.key).toBe("qa-west");
    await request(app)
      .post(path)
      .set("Authorization", owner)
      .send(input)
      .expect(409);
    await request(app)
      .post(another)
      .set("Authorization", owner)
      .send(input)
      .expect(201);
    await request(app).get(path).set("Authorization", owner).expect(200);
    const item = path + "/" + environment.id;
    await request(app).get(item).set("Authorization", owner).expect(200);
    await request(app).get(item).set("Authorization", other).expect(404);
    await request(app).delete(item).set("Authorization", other).expect(404);
    await request(app)
      .delete(another + "/" + environment.id)
      .set("Authorization", owner)
      .expect(404);
    await request(app)
      .patch(item)
      .set("Authorization", owner)
      .send({ key: "new" })
      .expect(400);
    const edit = await request(app)
      .patch(item)
      .set("Authorization", owner)
      .send({ name: "QA", description: null })
      .expect(200);
    expect(edit.body.environment).toMatchObject({
      key: "qa-west",
      name: "QA",
      description: null,
    });
    await request(app).delete(item).set("Authorization", owner).expect(204);
  });

  it("initializes disabled flag configurations and protects dependent records", async () => {
    const project = await createProject(owner);
    const path = base + "/" + project.id;
    await pool.query(
      "insert into feature_flags(project_id, key, name) values ($1,'checkout','Checkout')",
      [project.id],
    );
    const result = await request(app)
      .post(path + "/environments")
      .set("Authorization", owner)
      .send({ name: "QA" })
      .expect(201);
    const environmentId = result.body.environment.id;
    await request(app)
      .delete(path + "/environments/" + environmentId)
      .set("Authorization", owner)
      .expect(409);
    await request(app).delete(path).set("Authorization", owner).expect(409);
    expect(
      (
        await pool.query(
          "select enabled from flag_configurations where environment_id=$1",
          [environmentId],
        )
      ).rows,
    ).toEqual([{ enabled: false }]);
  });
});
