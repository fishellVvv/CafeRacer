import { describe, expect, it } from "vitest";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { installTestEnvironment, testTarget } from "./support/postgres-target.js";
import { neonConfiguration, verifyNeonConnection } from "../db/security/neon-materialization.js";

// Synthetic credentials for pure validation only; never a usable local connection.
const syntheticUri = new URL("postgres://localhost:5432/caferacer_test?sslmode=disable");
syntheticUri.username = "caferacer_migrator"; syntheticUri.password = "fictional";
const migration = { DATABASE_URL: syntheticUri.toString() };
const app = { PGHOST: "localhost", PGPORT: "5432", PGDATABASE: "caferacer_dev",
  PGUSER: "caferacer_app", PGPASSWORD: "fictional" };

it("imports operational CLI modules without reading credentials, writing or connecting", () => {
  const script = `
    import fs from 'node:fs'; import pg from 'pg';
    import { syncBuiltinESMExports } from 'node:module';
    const read = fs.readFileSync;
    fs.readFileSync = (path, ...args) => { if (String(path).includes('.env')) throw new Error('Private read on import'); return read(path, ...args); };
    fs.writeFileSync = () => { throw new Error('Write on import'); }; syncBuiltinESMExports();
    pg.Client.prototype.connect = () => { throw new Error('Connection on import'); };
    for (const file of ['security/development-materialization.js','security/neon-materialization.js','security/session-infrastructure.js','security/app-privileges.js','seeds/minimal-demo.js','seeds/establishments-demo.js']) await import(new URL('./backend/db/' + file, 'file:///' + process.cwd().replaceAll('\\\\','/') + '/'));
    console.log('imports-safe');
  `;
  expect(execFileSync(process.execPath, ['--input-type=module', '-e', script],
    { cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8' }).trim()).toBe('imports-safe');
});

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

describe("explicit Neon preparation, without network connections", () => {
  const host = "ep-fictitious.c-2.eu-central-1.aws.neon.tech";
  const remote = {
    NEON_EXPECTED_HOST: host, NEON_LOCALE_PROVIDER: "c", NEON_COLLATE: "C.UTF-8", NEON_CTYPE: "C.UTF-8", NEON_LOCALE: "",
    NEON_MIGRATOR_DATABASE_URL: `postgresql://caferacer_migrator:fictitious%21@${host}/neondb?sslmode=verify-full`,
    NEON_APP_DATABASE_URL: `postgresql://caferacer_app:fictitious%21@${host}/neondb?sslmode=verify-full`,
  };
  it("pins the direct endpoint and roles, verifies TLS and keeps URLs out of client arguments", () => {
    const config = neonConfiguration(remote);
    expect(config.migrator.client).toMatchObject({ host, database: "neondb", user: "caferacer_migrator", password: "fictitious!",
      ssl: { rejectUnauthorized: true, servername: host }, options: "-c search_path=pg_catalog,public" });
    expect(config.app.client.user).toBe("caferacer_app");
    expect(config.locale).toEqual({ provider: "c", collation: "C.UTF-8", ctype: "C.UTF-8", name: "" });
  });
  it("rejects wrong targets, owner credentials, pooled endpoints and weakened or additional URI options", () => {
    for (const uri of [remote.NEON_MIGRATOR_DATABASE_URL.replace(host, "ep-other.eu-central-1.aws.neon.tech"),
      remote.NEON_MIGRATOR_DATABASE_URL.replace("/neondb", "/other"),
      remote.NEON_MIGRATOR_DATABASE_URL.replace("caferacer_migrator", "neondb_owner"),
      remote.NEON_MIGRATOR_DATABASE_URL.replace("verify-full", "require"),
      remote.NEON_MIGRATOR_DATABASE_URL + "&options=-csearch_path%3Dother",
      remote.NEON_MIGRATOR_DATABASE_URL + "&sslmode=disable"]) {
      expect(() => neonConfiguration({ ...remote, NEON_MIGRATOR_DATABASE_URL: uri })).toThrow();
    }
    expect(() => neonConfiguration({ ...remote, NEON_EXPECTED_HOST: host.replace(".c-2", "-pooler.c-2") })).toThrow();
    expect(() => neonConfiguration({ ...remote, NEON_APP_DATABASE_URL: remote.NEON_MIGRATOR_DATABASE_URL })).toThrow();
    expect(() => neonConfiguration({ ...remote, CAFERACER_NEON_MIGRATION_URL: "unreviewed override" })).toThrow();
  });
  it("requires an explicitly reviewed locale and leaves local destination guards intact", () => {
    for (const settings of [{ NEON_LOCALE_PROVIDER: undefined }, { NEON_COLLATE: "" }, { NEON_LOCALE_PROVIDER: "unknown" },
      { NEON_LOCALE_PROVIDER: "i", NEON_LOCALE: "" }]) expect(() => neonConfiguration({ ...remote, ...settings })).toThrow();
    expect(() => testTarget({ DATABASE_URL: remote.NEON_MIGRATOR_DATABASE_URL }, app)).toThrow();
  });
  it("refuses write stages before reading private settings unless explicitly confirmed", () => {
    for (const stage of ["migrate", "permissions"]) {
      expect(() => execFileSync(process.execPath, ['backend/db/security/neon-materialization.js', stage],
        { cwd: fileURLToPath(new URL('../../', import.meta.url)), stdio: 'pipe' })).toThrow();
    }
  });

  it("accepts authorized client TLS behind a proxy even when the database reports a non-TLS server leg", async () => {
    const row = { database: "neondb", role: "caferacer_migrator", login: "caferacer_migrator", version: 180006, recovery: false, tls: false };
    const client = { ssl: neonConfiguration(remote).migrator.client.ssl, connectionParameters: { host },
      connection: { stream: { encrypted: true, authorized: true } },
      query: async sql => { expect(sql).not.toContain("pg_stat_ssl"); return { rows: [row] }; } };
    await expect(verifyNeonConnection(client, row.role)).resolves.toBeUndefined();
    for (const changed of [{ version: 180005 }, { recovery: true }, { database: "other" }, { login: "neondb_owner" }, { role: "neondb_owner" }]) {
      client.query = async () => ({ rows: [{ ...row, ...changed }] });
      await expect(verifyNeonConnection(client, row.role)).rejects.toThrow();
    }
  });

  it("rejects missing, unencrypted or unauthorized client sockets and weakened TLS options before querying", async () => {
    const config = neonConfiguration(remote).migrator.client;
    const query = async () => { throw new Error("Unexpected query before TLS validation"); };
    for (const stream of [undefined, { encrypted: false, authorized: true }, { encrypted: true, authorized: false }]) {
      await expect(verifyNeonConnection({ ssl: config.ssl, connectionParameters: { host }, connection: { stream }, query }, "caferacer_migrator"))
        .rejects.toThrow("An encrypted, certificate-authorized client socket is required");
    }
    for (const ssl of [{ ...config.ssl, rejectUnauthorized: false }, { ...config.ssl, servername: "wrong.invalid" }]) {
      await expect(verifyNeonConnection({ ssl, connectionParameters: { host }, connection: { stream: { encrypted: true, authorized: true } }, query }, "caferacer_migrator"))
        .rejects.toThrow("Certificate and hostname verification must remain enabled");
    }
  });
});
