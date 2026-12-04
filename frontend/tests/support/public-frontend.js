import { createServer } from "vite";
import { startPublicApi } from "../../../backend/tests/support/public-api.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

export async function startPublicFrontend(config, options) {
  const api = await startPublicApi(config, options);
  let vite;
  try {
    vite = await createServer({ root: repoPath("frontend"),
      configFile: repoPath("frontend/vite.config.js"),
      server: { host: "127.0.0.1", port: 0, strictPort: true,
        proxy: { "/api": { target: api.origin } } } });
    await vite.listen();
    return { api, origin: `http://127.0.0.1:${vite.httpServer.address().port}`,
      async close() { try { await vite.close(); } finally { await api.close(); } } };
  } catch {
    if (vite) await vite.close(); await api.close();
    throw new Error("Temporary frontend failed to start.");
  }
}
