import { randomUUID } from "node:crypto";
import type { Express } from "express";
import pg from "pg";
import request from "supertest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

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
    await request(app).post("/api/v1/auth/register").send({ ...credentials, name: "Tester" }).expect(201);
    const login = await request(app).post("/api/v1/auth/login").send(credentials).expect(200);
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
    const response = await request(app).post(base).set("Authorization", token).send({ name: "Checkout" }).expect(201);
    return response.body.project;
  }

  it("limits access to owned projects and preserves stable keys across edits", async () => {
    await request(app).get(base).expect(401);
    const project = await createProject(owner);
    const second = await createProject(other);
    expect(second.key).not.toBe(project.key);
    expect(project.environments.map((item: { key: string }) => item.key).sort()).toEqual(["development", "production", "staging"]);
    const path = base + "/" + project.id;
    const list = await request(app).get(base + "?limit=1").set("Authorization", other).expect(200);
    expect(list.body.projects.map((item: { id: string }) => item.id)).toEqual([second.id]);
    await request(app).get(path).set("Authorization", other).expect(404);
    await request(app).patch(path).set("Authorization", other).send({ name: "No" }).expect(404);
    await request(app).delete(path).set("Authorization", other).expect(404);
    await request(app).post(base).set("Authorization", owner).send({ name: "X", ownerId: second.ownerId }).expect(400);
    const updated = await request(app).patch(path).set("Authorization", owner).send({ name: "Cart", description: "Web" }).expect(200);
    expect(updated.body.project).toMatchObject({ key: project.key, name: "Cart", description: "Web" });
    await request(app).get(path).set("Authorization", owner).expect(200);
    await request(app).delete(path).set("Authorization", owner).expect(204);
    expect((await pool.query("select id from environments where project_id=$1", [project.id])).rows).toHaveLength(0);
  });

  it("rolls back the project if inserting a default environment fails", async () => {
    await pool.query("alter table environments add constraint fail_default check (key <> 'staging') not valid");
    try {
      await request(app).post(base).set("Authorization", owner).send({ name: "Rollback probe" }).expect(500);
      expect((await pool.query("select id from projects where name='Rollback probe'")).rows).toHaveLength(0);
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
    const result = await request(app).post(path).set("Authorization", owner).send(input).expect(201);
    const environment = result.body.environment;
    expect(environment.key).toBe("qa-west");
    await request(app).post(path).set("Authorization", owner).send(input).expect(409);
    await request(app).post(another).set("Authorization", owner).send(input).expect(201);
    await request(app).get(path).set("Authorization", owner).expect(200);
    const item = path + "/" + environment.id;
    await request(app).get(item).set("Authorization", owner).expect(200);
    await request(app).get(item).set("Authorization", other).expect(404);
    await request(app).delete(item).set("Authorization", other).expect(404);
    await request(app).delete(another + "/" + environment.id).set("Authorization", owner).expect(404);
    await request(app).patch(item).set("Authorization", owner).send({ key: "new" }).expect(400);
    const edit = await request(app).patch(item).set("Authorization", owner).send({ name: "QA", description: null }).expect(200);
    expect(edit.body.environment).toMatchObject({ key: "qa-west", name: "QA", description: null });
    await request(app).delete(item).set("Authorization", owner).expect(204);
  });

  it("initializes disabled flag configurations and protects dependent records", async () => {
    const project = await createProject(owner);
    const path = base + "/" + project.id;
    await pool.query("insert into feature_flags(project_id, key, name) values ($1,'checkout','Checkout')", [project.id]);
    const result = await request(app).post(path + "/environments").set("Authorization", owner).send({ name: "QA" }).expect(201);
    const environmentId = result.body.environment.id;
    await request(app).delete(path + "/environments/" + environmentId).set("Authorization", owner).expect(409);
    await request(app).delete(path).set("Authorization", owner).expect(409);
    expect((await pool.query("select enabled from flag_configurations where environment_id=$1", [environmentId])).rows)
      .toEqual([{ enabled: false }]);
  });
});
