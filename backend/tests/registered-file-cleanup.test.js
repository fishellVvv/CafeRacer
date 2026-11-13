import { describe, expect, it, vi } from "vitest";
import { cleanupOptions, verifyLocalInspectionTarget } from "../src/modules/files/cleanup-registered-cli.js";

describe("manual file cleanup configuration", () => {
  const env = { CAFERACER_CLEANUP_LOCAL_DATABASE_URL: "postgres://app:secret@localhost/test",
    CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "local", BLOB_READ_WRITE_TOKEN: "production" };
  it("requires an explicitly selected environment and defaults to inspection", () => {
    expect(cleanupOptions(["--environment=local"], env)).toMatchObject({ environment: "local", execute: false, limit: 25 });
    expect(cleanupOptions(["--environment=local", "--execute", "--limit=100"], env)).toMatchObject({ execute: true, limit: 100 });
    for (const args of [[], ["--environment=preview"], ["--environment=local", "--limit=101"],
      ["--environment=local", "--execute", "--execute"], ["--environment=local", "--unknown"]]) {
      expect(() => cleanupOptions(args, env)).toThrow();
    }
    expect(() => cleanupOptions(["--environment=local"], { ...env, VERCEL_ENV: "production" })).toThrow();
  });
});

describe("local orphan inspection safeguards", () => {
  const env = { PGHOST: "localhost", PGPORT: "5432", PGDATABASE: "caferacer_dev", PGUSER: "caferacer_app", PGPASSWORD: "fake",
    CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "vercel_blob_rw_DevelopmentStore_fake", CAFERACER_BLOB_LOCAL_STORE_ID: "store_DevelopmentStore" };
  const args = ["--environment=local", "--scope=orphans"];
  it("requires an isolated explicit store and remains read-only", () => {
    expect(cleanupOptions(args, env)).toMatchObject({ scope: "orphans", environment: "local", execute: false, limit: 25, storeId: "DevelopmentStore",
      connection: { host: "localhost", port: 5432, database: "caferacer_dev", user: "caferacer_app", password: "fake" } });
    expect(() => cleanupOptions([...args, "--execute"], env)).toThrow("absence of in-flight uploads");
    expect(() => cleanupOptions([...args, "--after-id=1"], env)).toThrow();
    expect(() => cleanupOptions([...args, "--scope=registered"], env)).toThrow();
    expect(() => cleanupOptions(["--environment=local", "--scope=unknown"], env)).toThrow();
  });
  it.each([
    { PGHOST: "remote.invalid" }, { PGHOST: "/tmp" }, { PGHOST: "" }, { PGDATABASE: "caferacer_test" }, { PGDATABASE: "production" },
    { PGUSER: "caferacer_migrator" }, { PGUSER: undefined }, { PGPORT: undefined }, { PGPORT: "0" }, { PGPORT: "65536" },
    { PGPORT: "5432\n" }, { PGPORT: "5432?options=unsafe" }, { PGPASSWORD: undefined }, { PGPASSWORD: "" },
  ])("rejects incompatible or missing PG configuration", patch => {
    expect(() => cleanupOptions(args, { ...env, ...patch })).toThrow("Invalid local inspection target");
  });
  it("uses PG variables without URL overrides or legacy configuration fallbacks", () => {
    const options = cleanupOptions(args, { ...env, DATABASE_URL: "postgres://fake@remote.invalid/production",
      CAFERACER_CLEANUP_LOCAL_DATABASE_URL: "postgres://fake@remote.invalid/production" });
    expect(options).not.toHaveProperty("connectionString");
    expect(options.connection).toEqual({ host: env.PGHOST, port: 5432, database: env.PGDATABASE, user: env.PGUSER, password: env.PGPASSWORD });
    expect(() => cleanupOptions(args, { ...env, PGDATABASE: undefined, CAFERACER_CLEANUP_LOCAL_DATABASE_URL: "postgres://fake@localhost/caferacer_dev" })).toThrow();
    expect(() => cleanupOptions(args, { ...env, CAFERACER_BLOB_LOCAL_STORE_ID: undefined, CAFERACER_CLEANUP_LOCAL_BLOB_STORE_ID: "DevelopmentStore" })).toThrow();
  });
  it.each(["localhost", "127.0.0.1", "::1"])("accepts an explicit loopback PGHOST", host => {
    expect(cleanupOptions(args, { ...env, PGHOST: host }).connection.host).toBe(host);
  });
  it.each(["DevelopmentStore", "store_DevelopmentStore"])("matches the complete official or bare store ID without changing its case", storeId => {
    expect(cleanupOptions(args, { ...env, CAFERACER_BLOB_LOCAL_STORE_ID: storeId }).storeId).toBe("DevelopmentStore");
  });
  it("rejects missing, mismatched, shared and remote environment bindings", () => {
    for (const patch of [
      { CAFERACER_BLOB_LOCAL_STORE_ID: undefined }, { CAFERACER_BLOB_LOCAL_STORE_ID: "store_other" },
      { CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "unrecognized-token" }, { CAFERACER_BLOB_LOCAL_STORE_ID: "../other" },
      { CAFERACER_BLOB_LOCAL_STORE_ID: "store_Development" }, { CAFERACER_BLOB_LOCAL_STORE_ID: "store_developmentstore" },
      { CAFERACER_BLOB_LOCAL_STORE_ID: "store_store_DevelopmentStore" }, { CAFERACER_BLOB_LOCAL_STORE_ID: "store_DevelopmentStore\n" },
      { CAFERACER_BLOB_LOCAL_STORE_ID: "store_" }, { BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_DevelopmentStore_other" },
      { CAFERACER_BLOB_PREVIEW_READ_WRITE_TOKEN: "vercel_blob_rw_DevelopmentStore_other" },
      { BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_developmentstore_other" }, { VERCEL_ENV: "production" },
    ]) expect(() => cleanupOptions(args, { ...env, ...patch })).toThrow();
    expect(() => cleanupOptions(["--environment=production", "--scope=orphans"], {
      ...env, CAFERACER_CLEANUP_PRODUCTION_DATABASE_URL: "postgres://fake:fake@remote.invalid/production", BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_prodstore_fake",
    })).toThrow("local Development");
  });
  it("checks the effective database identity before any storage inventory", async () => {
    const identity = { database: "caferacer_dev", role: "caferacer_app", login: "caferacer_app", address: "127.0.0.1", read_only: true };
    const pool = { query: vi.fn(async () => ({ rows: [identity] })) };
    await expect(verifyLocalInspectionTarget(pool)).resolves.toBeUndefined();
    for (const change of [{ database: "caferacer_test" }, { database: "production" }, { role: "caferacer_migrator" },
      { login: "caferacer_migrator" }, { address: "10.0.0.1" }, { address: null }, { read_only: false }, { read_only: undefined }]) {
      pool.query.mockResolvedValueOnce({ rows: [{ ...identity, ...change }] });
      await expect(verifyLocalInspectionTarget(pool)).rejects.toThrow("does not match");
    }
    expect(pool.query.mock.calls.every(([sql]) => sql.startsWith("SELECT "))).toBe(true);
  });
});
