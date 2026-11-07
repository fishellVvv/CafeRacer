import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import process from "node:process";
import { parseEnv } from "node:util";
import { repoPath } from "./paths.mjs";

// Test-only configuration: ambient PG* and DATABASE_URL never choose a target.
export function testTarget(migratorEnv, appEnv) {
  const uri = new URL(migratorEnv.DATABASE_URL);
  assert(["postgres:", "postgresql:"].includes(uri.protocol), "Invalid protocol");
  assert.equal(decodeURIComponent(uri.pathname), "/caferacer_test", "Test database required");
  assert.equal(decodeURIComponent(uri.username), "caferacer_migrator", "Migrator required");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(uri.hostname), "Loopback required");
  assert(!uri.hash && [...uri.searchParams].every(([key, value]) =>
    key === "sslmode" && value === "disable"), "Only local non-TLS configuration supported");
  const port = Number(uri.port || "5432");
  assert(Number.isInteger(port) && port >= 1 && port <= 65535, "Invalid port");
  const host = uri.hostname.replace(/^\[|\]$/gu, "");
  assert.equal(appEnv.PGUSER, "caferacer_app", "Application role required");
  assert.equal(appEnv.PGHOST, host, "Private configurations must refer to the same host");
  assert.equal(Number(appEnv.PGPORT || 5432), port, "Private configurations must refer to the same port");
  assert(uri.password && appEnv.PGPASSWORD, "Private passwords required");
  const common = { host, port, database: "caferacer_test", ssl: false, options: "",
    connectionTimeoutMillis: 5000, statement_timeout: 10000, lock_timeout: 2000 };
  return {
    owner: { ...common, user: "caferacer_migrator", password: decodeURIComponent(uri.password),
      application_name: "caferacer_i015_fixtures" },
    app: { ...common, user: "caferacer_app", password: appEnv.PGPASSWORD,
      application_name: "caferacer_i015_api" },
  };
}

export function readTestTarget() {
  try {
    return testTarget(
      parseEnv(readFileSync(repoPath("backend/.env.dbmate.test"), "utf8")),
      parseEnv(readFileSync(repoPath("backend/.env"), "utf8")),
    );
  } catch {
    throw new Error("Invalid private test configuration; credentials and paths omitted.");
  }
}

export function installTestEnvironment(config) {
  const keys = Object.keys(process.env).filter(key => key.startsWith("PG") || key === "DATABASE_URL");
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
  Object.assign(process.env, { PGHOST: config.host, PGPORT: String(config.port),
    PGDATABASE: config.database, PGUSER: config.user, PGPASSWORD: config.password,
    PGSSLMODE: "disable", PGOPTIONS: "", PGAPPNAME: config.application_name });
  return () => {
    for (const key of Object.keys(process.env)) if (key.startsWith("PG") || key === "DATABASE_URL") delete process.env[key];
    Object.assign(process.env, previous);
  };
}
