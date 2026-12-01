import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { QueryClient } from "@tanstack/react-query";
import { destination } from "../features/auth/destination";
import { loginSchema, registerSchema } from "../features/auth/schemas";

test("validates credentials and accepts internal management destinations", () => {
  for (const url of [
    "//evil.example",
    "https://evil.example",
    "/login",
    "/dashboard/../login",
    "/dashboard\\evil",
  ]) {
    assert.equal(destination(url), "/dashboard");
  }
  assert.equal(
    destination("/projects/one?view=flags"),
    "/projects/one?view=flags",
  );
  assert.equal(
    loginSchema.parse({ email: " A@Example.com ", password: "x" }).email,
    "a@example.com",
  );
  assert.equal(
    registerSchema.safeParse({
      name: "A",
      email: "a@example.com",
      password: "short",
      confirmPassword: "short",
    }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({
      name: "A",
      email: "a@example.com",
      password: "long-enough-password",
      confirmPassword: "different",
    }).success,
    false,
  );
});

test("restores, shares refreshes, handles stale responses and clears private state", async () => {
  process.env.NEXT_PUBLIC_API_URL = "http://localhost:3000/api/v1";
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: new EventTarget(),
  });
  const { apiClient } = await import("../lib/api-client");
  const { authApi } = await import("../features/auth/api");
  const { browserSession, snapshot } = await import("../features/auth/session");
  const client = new QueryClient();
  let refreshes = 0;
  let current = "";
  let failRefresh = false;
  let failLogout = false;
  let release: (() => void) | undefined;
  const user = {
    id: "1",
    name: "A",
    email: "a@example.com",
    createdAt: "today",
    updatedAt: "today",
  };
  function reject(config: InternalAxiosRequestConfig, status: number) {
    throw new AxiosError(
      "Request failed",
      undefined,
      config,
      {},
      {
        status,
        statusText: "Error",
        data: { error: "Request failed" },
        headers: {},
        config,
      },
    );
  }
  apiClient.defaults.adapter = async (config) => {
    let data: unknown;
    switch (config.url) {
      case "/auth/register":
        data = { user };
        break;
      case "/auth/login":
        if (JSON.parse(config.data).password === "bad") reject(config, 401);
        current = "login";
        data = { accessToken: current };
        break;
      case "/auth/logout":
        if (failLogout) reject(config, 503);
        current = "";
        break;
      case "/auth/refresh":
        refreshes++;
        await delay(15);
        if (failRefresh) reject(config, 503);
        if (!current) reject(config, 401);
        current = "fresh-" + refreshes;
        data = { accessToken: current };
        break;
      default:
        if (config.url === "/outstanding") {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
          data = { user };
          break;
        }
        if (
          config.url === "/slow" &&
          !config.headers.get("Authorization")?.toString().includes("fresh")
        ) {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        }
        if (config.headers.get("Authorization") !== "Bearer " + current)
          reject(config, 401);
        data = { user };
    }
    return { data, status: 200, statusText: "OK", headers: {}, config };
  };
  const service = browserSession(client);
  assert.equal(browserSession(client), service);
  await service.restore();
  assert.equal(snapshot().status, "unauthenticated");
  await authApi.register({
    name: "A",
    email: user.email,
    password: "long-enough-password",
  });
  await assert.rejects(service.login({ email: user.email, password: "bad" }));
  assert.equal(refreshes, 1);
  await service.login({ email: user.email, password: "valid" });
  assert.equal(snapshot().status, "authenticated");
  const slow = apiClient.get("/slow");
  await delay(0);
  current = "expired";
  await Promise.all([apiClient.get("/projects"), apiClient.get("/projects")]);
  release?.();
  await slow;
  assert.equal(refreshes, 2);
  failRefresh = true;
  await service.restore();
  assert.equal(snapshot().status, "error");
  failRefresh = false;
  await service.restore();
  assert.equal(snapshot().status, "authenticated");
  client.setQueryData(["private"], user);
  const outstanding = apiClient.get("/outstanding");
  const restore = service.restore();
  await delay(1);
  failLogout = true;
  await service.logout();
  release?.();
  await assert.rejects(outstanding, { code: "ERR_CANCELED" });
  await restore;
  assert.equal(snapshot().status, "logout-error");
  assert.equal(client.getQueryData(["private"]), undefined);
  const before = refreshes;
  await service.restore();
  assert.equal(refreshes, before);
  failLogout = false;
  await service.logout();
  assert.equal(snapshot().status, "unauthenticated");
  user.id = "2";
  user.email = "second@example.com";
  await service.login({ email: user.email, password: "valid" });
  assert.deepEqual(snapshot(), { status: "authenticated", user });
  assert.equal(client.getQueryData(["private"]), undefined);
});
