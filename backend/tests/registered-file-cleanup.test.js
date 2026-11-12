import { describe, expect, it } from "vitest";
import { cleanupOptions } from "../src/modules/files/cleanup-registered-cli.js";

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
