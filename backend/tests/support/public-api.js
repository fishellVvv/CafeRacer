import assert from "node:assert/strict";
import { once } from "node:events";
import { installTestEnvironment } from "./postgres-target.js";

export async function startPublicApi(config, { fileStorage } = {}) {
  const restore = installTestEnvironment(config);
  let server, pool;
  try {
    ({ pool } = await import("../../src/db/pool.js"));
    const { rows: [identity] } = await pool.query("SELECT current_database() AS database,current_user AS role,inet_server_port() AS port");
    assert.deepEqual(identity, { database: "caferacer_test", role: "caferacer_app", port: config.port });
    const { default: defaultApp, createApp } = await import("../../src/app.js");
    const app = fileStorage ? createApp({ fileStorage }) : defaultApp;
    server = app.listen(0, "127.0.0.1"); await once(server, "listening");
    return { app, server, pool, origin: `http://127.0.0.1:${server.address().port}`,
      async close() { await new Promise(done => server.close(done)); await pool.end(); restore(); } };
  } catch {
    if (server) await new Promise(done => server.close(done));
    if (pool) await pool.end(); restore();
    throw new Error("Test API identity/startup failed; connection details omitted.");
  }
}
