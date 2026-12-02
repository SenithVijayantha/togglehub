import "dotenv/config";
import request from "supertest";
import { expect, it } from "vitest";
import app from "../src/app";
import { env } from "../src/config/env";

// Preflight responses end before authentication, so these checks need no database.
it("allows only the dashboard origin to preflight evaluation with the API key header", async () => {
  const allowed = await request(app)
    .options("/api/v1/evaluate/new-checkout")
    .set("Origin", env.CORS_ORIGIN)
    .set("Access-Control-Request-Method", "GET")
    .set("Access-Control-Request-Headers", "x-api-key");
  expect(allowed.status).toBe(204);
  expect(allowed.headers["access-control-allow-origin"]).toBe(env.CORS_ORIGIN);
  expect(allowed.headers["access-control-allow-headers"]).toBe("X-API-Key");
  expect(allowed.headers["access-control-allow-methods"]).toBe("GET");
  expect(allowed.headers["access-control-allow-credentials"]).toBeUndefined();

  const denied = await request(app)
    .options("/api/v1/evaluate/new-checkout")
    .set("Origin", "https://attacker.example")
    .set("Access-Control-Request-Method", "GET")
    .set("Access-Control-Request-Headers", "x-api-key");
  expect(denied.headers["access-control-allow-origin"]).not.toBe("https://attacker.example");
});
