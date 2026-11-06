import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { logger } from "../logging/logger.js";

export function requestContext(req, res, next) {
  const started = performance.now();
  req.requestId = randomUUID();
  req.log = logger.child({ requestId: req.requestId });
  res.set("X-Request-ID", req.requestId);

  res.once("finish", () => {
    const level = res.statusCode >= 400 && res.statusCode < 500 ? "warn" : "info";
    req.log[level]({
      event: "http.request.completed",
      method: req.method,
      route: req.route?.path,
      status: res.statusCode,
      durationMs: Math.round((performance.now() - started) * 100) / 100,
    });
  });

  next();
}
