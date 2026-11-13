import { pathToFileURL } from "node:url";
import pg from "pg";
import { privateBlobStorage } from "./blob-storage.js";
import { cleanupRegisteredFiles } from "./registered-file-cleanup.js";
import { inspectOrphanFiles, normalizeStoreId } from "./orphan-file-inspection.js";

export function cleanupOptions(args, env) {
  let environment, limit = 25, execute = false, afterId = "0", scope = "registered";
  const seen = new Set();
  for (const arg of args) {
    const [key, value, ...extra] = arg.split("=");
    if (seen.has(key) || extra.length) throw new Error("Invalid options");
    seen.add(key);
    if (key === "--environment" && ["local", "preview", "production"].includes(value)) environment = value;
    else if (key === "--scope" && ["registered", "orphans"].includes(value)) scope = value;
    else if (key === "--limit" && /^\d+$/u.test(value ?? "")) limit = Number(value);
    else if (key === "--after-id" && /^(0|[1-9]\d{0,18})$/u.test(value ?? "") && BigInt(value) <= 9223372036854775807n) afterId = value;
    else if (key === "--execute" && value === undefined) execute = true;
    else throw new Error("Invalid options");
  }
  if (!environment || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
      (env.VERCEL_ENV && env.VERCEL_ENV !== environment)) throw new Error("Invalid environment or limit");
  const tokenKey = environment === "production" ? "BLOB_READ_WRITE_TOKEN" : `CAFERACER_BLOB_${environment.toUpperCase()}_READ_WRITE_TOKEN`;
  let storeId, connection, connectionString;
  if (scope === "orphans") {
    if (execute) throw new Error("Orphan deletion is unavailable: absence of in-flight uploads cannot be verified");
    if (environment !== "local" || seen.has("--after-id")) throw new Error("Orphan inspection requires local Development without a file ID cursor");
    if (!["localhost", "127.0.0.1", "::1"].includes(env.PGHOST) || env.PGDATABASE !== "caferacer_dev" || env.PGUSER !== "caferacer_app" ||
        typeof env.PGPORT !== "string" || !/^[0-9]{1,5}(?![\s\S])/u.test(env.PGPORT) || Number(env.PGPORT) < 1 || Number(env.PGPORT) > 65535 ||
        typeof env.PGPASSWORD !== "string" || !env.PGPASSWORD.length) throw new Error("Invalid local inspection target");
    connection = { host: env.PGHOST, port: Number(env.PGPORT), database: env.PGDATABASE, user: env.PGUSER, password: env.PGPASSWORD };
    storeId = normalizeStoreId(env.CAFERACER_BLOB_LOCAL_STORE_ID);
    // The official store_ prefix is configuration-only. SDK 2.3.0 uses the bare
    // fourth token segment; compare it completely and preserve its case.
    const tokenStore = token => typeof token === "string" && token.startsWith("vercel_blob_rw_") ? token.split("_")[3] : null;
    if (!storeId || tokenStore(env[tokenKey]) !== storeId ||
        [env.BLOB_READ_WRITE_TOKEN, env.CAFERACER_BLOB_PREVIEW_READ_WRITE_TOKEN].some(token => tokenStore(token)?.toLowerCase() === storeId.toLowerCase())) throw new Error("Invalid or shared local Blob store configuration");
  } else {
    connectionString = env[`CAFERACER_CLEANUP_${environment.toUpperCase()}_DATABASE_URL`];
    if (!connectionString || !env[tokenKey]) throw new Error("Missing environment configuration");
    const url = new URL(connectionString);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname || url.pathname === "/") throw new Error("Invalid database target");
  }
  return { environment, limit, execute, afterId, scope, ...(connection ? { connection } : { connectionString }), ...(storeId ? { storeId } : {}) };
}

export async function verifyLocalInspectionTarget(pool) {
  const { rows } = await pool.query("SELECT current_database() AS database, current_user AS role, session_user AS login, host(inet_server_addr()) AS address, current_setting('transaction_read_only') = 'on' AS read_only");
  const identity = rows[0];
  if (rows.length !== 1 || identity.database !== "caferacer_dev" || identity.role !== "caferacer_app" || identity.login !== "caferacer_app" ||
      !["127.0.0.1", "::1"].includes(identity.address) || identity.read_only !== true) throw new Error("Effective local inspection target does not match");
}

async function main() {
  const options = cleanupOptions(process.argv.slice(2), process.env);
  const pool = new pg.Pool({ ...(options.connection ?? { connectionString: options.connectionString }), connectionTimeoutMillis: 5000, statement_timeout: 10000,
    ...(!options.execute ? { options: "-c default_transaction_read_only=on" } : {}) });
  try {
    if (options.scope === "orphans") await verifyLocalInspectionTarget(pool);
    const storage = privateBlobStorage({ ...process.env, VERCEL_ENV: options.environment });
    const counts = options.scope === "orphans" ? await inspectOrphanFiles({ pool, storage, storeId: options.storeId, limit: options.limit })
      : await cleanupRegisteredFiles({ pool, storage, execute: options.execute, limit: options.limit, afterId: options.afterId });
    console.log(JSON.stringify({ mode: options.execute ? "execute" : "inspect", scope: options.scope, ...counts }));
    if (counts.failed) process.exitCode = 1;
  } finally { await pool.end(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error("File cleanup failed; private details omitted."); process.exitCode = 1; });
}
