import { createApp } from "./app.js";
import { sessionConfiguration } from "./security/session-config.js";
import { logger } from "./logging/logger.js";

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT debe ser un número entero entre 1 y 65535");
}

const app = createApp({ sessionConfig: sessionConfiguration() });
app.listen(port, (error) => {
  if (error) {
    logger.error({ event: "server.start.failed", err: error }, "No se pudo iniciar CafeRacer API");
    process.exitCode = 1;
    return;
  }

  logger.info({ event: "server.started", port }, "CafeRacer API iniciada");
});
