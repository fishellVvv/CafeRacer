import { describe, expect, it } from "vitest";
import process from "node:process";
import { installTestEnvironment, testTarget } from "./support/postgres-target.mjs";

// Synthetic credentials for pure validation only; never a usable local connection.
const syntheticUri = new URL("postgres://localhost:5432/caferacer_test?sslmode=disable");
syntheticUri.username = "caferacer_migrator"; syntheticUri.password = "fictional";
const migration = { DATABASE_URL: syntheticUri.toString() };
const app = { PGHOST: "localhost", PGPORT: "5432", PGDATABASE: "caferacer_dev",
  PGUSER: "caferacer_app", PGPASSWORD: "fictional" };

describe("isolated integration target guards, without PostgreSQL", () => {
  it("uses the explicit test destination and only reuses application credentials", () => {
    const config = testTarget(migration, app);
    expect(config.app).toMatchObject({ host: "localhost", port: 5432, database: "caferacer_test", user: "caferacer_app" });
    expect(config.owner.user).toBe("caferacer_migrator");
  });
  it.each([
    migration.DATABASE_URL.replace("caferacer_test", "caferacer_dev"),
    migration.DATABASE_URL.replace("caferacer_test", "caferacer_repro"),
    migration.DATABASE_URL.replace("localhost", "remote.invalid"),
    migration.DATABASE_URL.replace("caferacer_migrator", "postgres"),
    migration.DATABASE_URL + "&options=-csearch_path%3Dother",
  ])("rejects an unsafe destination", DATABASE_URL => {
    expect(() => testTarget({ DATABASE_URL }, app)).toThrow();
  });
  it.each([{ ...app, PGUSER: "postgres" }, { ...app, PGHOST: "127.0.0.1" },
    { ...app, PGPORT: "5433" }, { ...app, PGPASSWORD: "" }])("rejects inconsistent private application settings", settings => {
    expect(() => testTarget(migration, settings)).toThrow();
  });
  it("replaces inherited PG targets/options and restores them without connecting", () => {
    const previous = process.env.PGDATABASE;
    process.env.PGDATABASE = "caferacer_dev"; process.env.PGSERVICE = "unexpected";
    const restore = installTestEnvironment(testTarget(migration, app).app);
    try {
      expect(process.env.PGDATABASE).toBe("caferacer_test"); expect(process.env.PGSERVICE).toBeUndefined();
      expect(process.env.PGOPTIONS).toBe("");
    } finally {
      restore(); delete process.env.PGSERVICE;
      if (previous === undefined) delete process.env.PGDATABASE; else process.env.PGDATABASE = previous;
    }
  });
});
