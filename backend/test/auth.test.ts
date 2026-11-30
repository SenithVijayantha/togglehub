import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import type { Express } from "express";
import jwt from "jsonwebtoken";
import pg from "pg";
import request from "supertest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const adminUrl = process.env.AUTH_TEST_DATABASE_URL;
const origin = "http://localhost:5173";
const secret = "test-only-secret-for-togglehub-authentication";
const base = "/api/v1/auth";
const credentials = { email: "person@example.test", password: "A long test password!" };

function refreshCookie(response: { headers: Record<string, unknown> }) {
  const cookies = response.headers["set-cookie"];
  if (!Array.isArray(cookies) || typeof cookies[0] !== "string") {
    throw new Error("Expected a refresh cookie");
  }
  return cookies[0];
}

describe.skipIf(!adminUrl)("authentication with PostgreSQL", () => {
  const databaseName = `togglehub_auth_test_${randomUUID().replaceAll("-", "")}`;
  let app: Express;
  let admin: pg.Client | undefined;
  let pool: pg.Pool | undefined;
  let appPool: pg.Pool | undefined;
  let createdDatabase = false;
  let userId: string;

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    await admin.query(`CREATE DATABASE "${databaseName}"`);
    createdDatabase = true;
    const url = new URL(adminUrl!);
    url.pathname = "/" + databaseName;
    pool = new pg.Pool({ connectionString: url.href });
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });

    vi.stubEnv("DATABASE_URL", url.href);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("JWT_SECRET", secret);
    vi.stubEnv("JWT_EXPIRES_IN", "15m");
    vi.stubEnv("CORS_ORIGIN", origin);
    vi.stubEnv("LOG_LEVEL", "silent");
    const appModule: typeof import("../src/app") = require("../dist/app");
    const dbModule: typeof import("../src/db") = require("../dist/db");
    app = appModule.default;
    appPool = dbModule.db.$client;
    const registered = await request(app).post(base + "/register")
      .send({ ...credentials, name: "Test User" }).expect(201);
    userId = registered.body.user.id;
  }, 20000);

  afterAll(async () => {
    try {
      await Promise.all([appPool?.end(), pool?.end()]);
    } finally {
      try {
        if (createdDatabase) await admin?.query(`DROP DATABASE "${databaseName}"`);
      } finally {
        await admin?.end();
        vi.unstubAllEnvs();
      }
    }
  });

  const login = () => request(app).post(base + "/login").send(credentials);
  const rotate = (cookie: string) => request(app).post(base + "/refresh")
    .set("Origin", origin).set("Cookie", cookie.split(";", 1)[0]);

  it("registers a user with normalized email and a safe response", async () => {
    const response = await request(app).post(base + "/register")
      .send({ ...credentials, name: " New User ", email: " NEW@Example.Test " }).expect(201);
    expect(response.body.user).toMatchObject({ name: "New User", email: "new@example.test" });
    expect(response.body.user).not.toHaveProperty("passwordHash");
    const result = await pool?.query("SELECT password_hash FROM users WHERE id = $1", [response.body.user.id]);
    expect(result?.rows[0].password_hash).toMatch(/^\$argon2id\$/);
  });

  it("rejects duplicate and invalid registrations", async () => {
    await request(app).post(base + "/register").send({ ...credentials, name: "Other" }).expect(409);
    await request(app).post(base + "/register").send({ name: "", email: "invalid", password: "short" }).expect(400);
    await request(app).post(base + "/register").type("json").send("{").expect(400, { error: "Invalid JSON body" });
  });

  it("uses the same login error for unknown emails and incorrect passwords", async () => {
    const error = { error: "Invalid email or password" };
    await request(app).post(base + "/login").send({ ...credentials, email: "unknown@example.test" }).expect(401, error);
    await request(app).post(base + "/login").send({ ...credentials, password: "wrong password" }).expect(401, error);
  });

  it("authenticates with Bearer tokens and persists only the refresh hash", async () => {
    await request(app).get(base + "/me").expect(401);
    const response = await login().expect(200);
    expect(Object.keys(response.body)).toEqual(["accessToken"]);
    const claims = jwt.verify(response.body.accessToken, secret);
    expect(typeof claims === "object" && (claims.exp ?? 0) - (claims.iat ?? 0)).toBe(900);
    expect(response.headers["cache-control"]).toBe("no-store");
    const cookie = refreshCookie(response);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
    const raw = cookie.split(";", 1)[0].split("=", 2)[1];
    const hash = createHash("sha256").update(raw).digest("hex");
    const result = await pool?.query(
      "SELECT token_hash, expires_at FROM refresh_sessions WHERE token_hash = $1 OR token_hash = $2", [hash, raw],
    );
    expect(result?.rows.map((row) => row.token_hash)).toEqual([hash]);
    expect(result?.rows[0].expires_at.getTime() - Date.now()).toBeGreaterThan(6.9 * 86400000);
    const me = await request(app).get(base + "/me")
      .set("Authorization", `Bearer ${response.body.accessToken}`).expect(200);
    expect(me.body.user).toMatchObject({ id: userId, email: credentials.email });
    expect(me.body.user).not.toHaveProperty("passwordHash");
  });

  it("rejects expired, malformed, wrongly signed, and wrong-algorithm access tokens", async () => {
    const payload = { tokenUse: "access" };
    const options = { subject: userId, issuer: "togglehub", audience: "togglehub-api" };
    for (const token of [
      "invalid",
      jwt.sign(payload, secret, { ...options, expiresIn: -1 }),
      jwt.sign(payload, "wrong-key", { ...options, expiresIn: 60 }),
      jwt.sign(payload, secret, { ...options, expiresIn: 60, algorithm: "HS384" }),
      jwt.sign({ tokenUse: "refresh" }, secret, { ...options, expiresIn: 60 }),
    ]) {
      await request(app).get(base + "/me").set("Authorization", `Bearer ${token}`).expect(401);
    }
  });

  it("rotates tokens and revokes the replacement when a used token is replayed", async () => {
    const first = refreshCookie(await login().expect(200));
    const response = await rotate(first).expect(200);
    const replacement = refreshCookie(response);
    expect(replacement).not.toBe(first);
    expect(response.body.accessToken).toEqual(expect.any(String));
    await rotate(first).expect(401);
    await rotate(replacement).expect(401);
  });

  it("serializes concurrent rotation attempts for the same token", async () => {
    const first = refreshCookie(await login().expect(200));
    const responses = await Promise.all([rotate(first), rotate(first)]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 401]);
    await rotate(refreshCookie(responses.find((response) => response.status === 200)!)).expect(401);
  });

  it("revokes the session and clears the cookie on logout", async () => {
    const first = refreshCookie(await login().expect(200));
    const response = await request(app).post(base + "/logout")
      .set("Origin", origin).set("Cookie", first.split(";", 1)[0]).expect(204);
    expect(refreshCookie(response)).toMatch(/^togglehub_refresh=;/);
    await rotate(first).expect(401);
  });

  it("rejects an expired refresh session", async () => {
    const cookie = refreshCookie(await login().expect(200));
    const raw = cookie.split(";", 1)[0].split("=", 2)[1];
    const hash = createHash("sha256").update(raw).digest("hex");
    await pool?.query("UPDATE refresh_sessions SET expires_at = now() WHERE token_hash = $1", [hash]);
    await rotate(cookie).expect(401);
  });

  it("rejects untrusted and missing origins for cookie requests", async () => {
    const first = refreshCookie(await login().expect(200)).split(";", 1)[0];
    await request(app).post(base + "/refresh").set("Cookie", first).expect(403);
    const denied = await request(app).post(base + "/logout")
      .set("Origin", "https://other.example.test").set("Cookie", first).expect(403);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
    const allowed = await rotate(first).expect(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(origin);
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("rate limits repeated login requests", async () => {
    for (let attempt = 0; attempt <= 20; attempt++) {
      const response = await request(app).post(base + "/login").send({});
      if (response.status === 429) {
        expect(response.headers["retry-after"]).toBeDefined();
        return;
      }
      expect(response.status).toBe(400);
    }
    throw new Error("Expected the login rate limit to reject requests");
  });
});
