import { createApp } from "./app.js";
import { sessionConfiguration } from "./security/session-config.js";

const onVercel = process.env.VERCEL === "1";
const production = process.env.VERCEL_ENV === "production";

export default createApp({
  sessionConfig: !onVercel || production ? sessionConfiguration() : undefined,
  ...(onVercel ? { vercelEnvironment: process.env.VERCEL_ENV ?? "unavailable" } : {}),
});
