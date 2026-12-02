const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { resolve } = require("node:path");
const { test } = require("node:test");

const databaseUrl =
  "postgresql://test-user:test-password@localhost:5432/togglehub";
const jwtSecret = "test-secret-for-environment-validation";
const required = { DATABASE_URL: databaseUrl, JWT_SECRET: jwtSecret };
const keys = [
  "NODE_ENV",
  "ENABLE_API_DOCS",
  "PORT",
  "DATABASE_URL",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "CORS_ORIGIN",
  "LOG_LEVEL",
];

function loadEnv(overrides) {
  const subprocessEnv = { ...process.env };
  delete subprocessEnv.LOCAL_HTTP_COOKIES;
  for (const key of keys) delete subprocessEnv[key];
  return spawnSync(
    process.execPath,
    [
      "-e",
      `const { env } = require("./dist/config/env");
     console.log(JSON.stringify({ config: env, frozen: Object.isFrozen(env) }));`,
    ],
    {
      cwd: resolve(__dirname, ".."),
      env: {
        ...subprocessEnv,
        DOTENV_CONFIG_PATH: resolve(__dirname, "missing.env"),
        ...overrides,
      },
      encoding: "utf8",
    },
  );
}

test("valid configuration uses defaults and is frozen", () => {
  const result = loadEnv(required);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    config: {
      NODE_ENV: "development",
      ENABLE_API_DOCS: true,
      PORT: 3000,
      DATABASE_URL: databaseUrl,
      JWT_SECRET: jwtSecret,
      JWT_EXPIRES_IN: "15m",
      CORS_ORIGIN: "http://localhost:5173",
      LOG_LEVEL: "info",
    },
    frozen: true,
  });
});

test("explicit settings are validated and normalized", () => {
  const result = loadEnv({
    ...required,
    NODE_ENV: "production",
    PORT: "0",
    DATABASE_URL:
      "postgres://user:encoded%40password@localhost/db?sslmode=require",
    JWT_EXPIRES_IN: "15m",
    CORS_ORIGIN: "https://app.example.com/",
    LOG_LEVEL: "warn",
  });
  assert.equal(result.status, 0, result.stderr);
  const { config } = JSON.parse(result.stdout);
  assert.equal(config.NODE_ENV, "production");
  assert.equal(config.ENABLE_API_DOCS, false);
  assert.equal(config.PORT, 0);
  assert.match(config.DATABASE_URL, /^postgres:\/\//);
  assert.equal(config.JWT_EXPIRES_IN, "15m");
  assert.equal(config.CORS_ORIGIN, "https://app.example.com");
  assert.equal(config.LOG_LEVEL, "warn");
});

test("missing database URL and JWT secret fail together", () => {
  const result = loadEnv({});
  assert.equal(result.status, 1);
  assert.match(result.stderr, /- DATABASE_URL /);
  assert.match(result.stderr, /- JWT_SECRET /);
});

test("invalid settings identify each field without printing values", () => {
  const result = loadEnv({
    NODE_ENV: "secret-mode-marker",
    ENABLE_API_DOCS: "invalid",
    PORT: "65536",
    DATABASE_URL: "https://user:database-marker@localhost/togglehub",
    JWT_SECRET: "jwt-marker",
    JWT_EXPIRES_IN: "0h",
    CORS_ORIGIN: "https://app.example.com/private",
    LOG_LEVEL: "verbose",
  });
  assert.equal(result.status, 1);
  for (const key of keys) assert.match(result.stderr, new RegExp(`- ${key} `));
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /secret-mode-marker|database-marker|jwt-marker/,
  );
});

test("blank and fractional ports are rejected", () => {
  for (const PORT of ["", "1.5"]) {
    const result = loadEnv({ ...required, PORT });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /- PORT /);
  }
});

test("PostgreSQL URLs with missing hosts, invalid ports, or malformed escapes are rejected", () => {
  for (const DATABASE_URL of [
    "postgresql:///db",
    "postgresql://localhost:invalid/db",
    "postgresql://user:%zz@localhost/db",
  ]) {
    const result = loadEnv({ ...required, DATABASE_URL });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /- DATABASE_URL /);
  }
});

test("demo cookies require a loopback HTTP origin", () => {
  const demo = { ...required, NODE_ENV: "production", LOCAL_HTTP_COOKIES: "true" };
  assert.equal(loadEnv(demo).status, 0);
  for (const CORS_ORIGIN of ["https://localhost", "http://localhost.example.com"]) {
    const result = loadEnv({ ...demo, CORS_ORIGIN });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /LOCAL_HTTP_COOKIES/);
  }
});
