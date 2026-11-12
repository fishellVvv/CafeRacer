import { pathToFileURL } from "node:url";
import pg from "pg";
import { privateBlobStorage } from "./blob-storage.js";
import { cleanupRegisteredFiles } from "./registered-file-cleanup.js";

export function cleanupOptions(args, env) {
  let environment, limit = 25, execute = false, afterId = "0";
  const seen = new Set();
  for (const arg of args) {
    const [key, value, ...extra] = arg.split("=");
    if (seen.has(key) || extra.length) throw new Error("Invalid options");
    seen.add(key);
    if (key === "--environment" && ["local", "preview", "production"].includes(value)) environment = value;
    else if (key === "--limit" && /^\d+$/u.test(value ?? "")) limit = Number(value);
    else if (key === "--after-id" && /^(0|[1-9]\d{0,18})$/u.test(value ?? "") && BigInt(value) <= 9223372036854775807n) afterId = value;
    else if (key === "--execute" && value === undefined) execute = true;
    else throw new Error("Invalid options");
  }
  if (!environment || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
      (env.VERCEL_ENV && env.VERCEL_ENV !== environment)) throw new Error("Invalid environment or limit");
  const connectionString = env[`CAFERACER_CLEANUP_${environment.toUpperCase()}_DATABASE_URL`];
  const tokenKey = environment === "production" ? "BLOB_READ_WRITE_TOKEN" : `CAFERACER_BLOB_${environment.toUpperCase()}_READ_WRITE_TOKEN`;
  if (!connectionString || !env[tokenKey]) throw new Error("Missing environment configuration");
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname || url.pathname === "/") throw new Error("Invalid database target");
  return { environment, limit, execute, connectionString, afterId };
}

async function main() {
  const options = cleanupOptions(process.argv.slice(2), process.env);
  const pool = new pg.Pool({ connectionString: options.connectionString });
  try {
    const storage = privateBlobStorage({ ...process.env, VERCEL_ENV: options.environment });
    const counts = await cleanupRegisteredFiles({ pool, storage, execute: options.execute, limit: options.limit, afterId: options.afterId });
    console.log(JSON.stringify({ mode: options.execute ? "execute" : "inspect", ...counts }));
    if (counts.failed) process.exitCode = 1;
  } finally { await pool.end(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error("File cleanup failed; private details omitted."); process.exitCode = 1; });
}
