import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "caferacer-api" },
  hooks: {
    logMethod(args, method) {
      // Pino otherwise copies err.message to msg before serializing err.
      if (args.length === 1 && (args[0] instanceof Error || args[0]?.err)) {
        args.push("Error técnico");
      }
      return method.apply(this, args);
    },
  },
  redact: {
    paths: [
      "password", "passwordHash", "token", "authorization", "cookie",
      "PGPASSWORD", "DATABASE_URL", "connectionString",
      "csrfToken", "sessionID", "sid", "secret", "SESSION_SECRET", "session",
      "*.password", "*.passwordHash", "*.token", "*.authorization",
      "*.cookie", "*.connectionString",
      "*.csrfToken", "*.sessionID", "*.sid", "*.secret", "*.SESSION_SECRET",
      "headers[\"x-csrf-token\"]", "headers[\"set-cookie\"]", "headers.cookie",
    ],
    remove: true,
  },
  serializers: {
    err(error) {
      // Driver messages, stacks and causes can contain SQL or credentials.
      // Log only the exception type and a recognizable technical code.
      return {
        type: error instanceof Error ? error.constructor.name : "UnknownError",
        code: typeof error?.code === "string" &&
          /^(?:[0-9A-Z]{5}|E[A-Z_]+)$/.test(error.code)
          ? error.code
          : undefined,
      };
    },
  },
});
