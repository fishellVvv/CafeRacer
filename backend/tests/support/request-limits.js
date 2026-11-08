import { createRequestLimiter } from "../../src/security/request-limits.js";

// Explicit counter double for existing HTTP/controlled-SQL suites. The same limiter
// policy runs; only PostgreSQL locking/persistence is replaced, not bypassed.
export function memoryRequestLimits({ clock = () => new Date() } = {}) {
  let state = new Map(), tail = Promise.resolve();
  const limiter = createRequestLimiter({
    transaction(operation) {
      const execute = async () => {
        const working = new Map([...state].map(([key, events]) => [key, [...events]]));
        const result = await operation({
          client: undefined,
          async lock(definitions, ip, email) {
            return { now: clock(), buckets: definitions.filter(definition => definition.subject !== "email" || email).map(definition => {
              const key = definition.counter + ":" + (definition.subject === "email" ? email.trim().toLowerCase() : ip);
              return { ...definition, key, events: working.get(key) ?? [] };
            }) };
          },
          async save(bucket, events) { working.set(bucket.key, [...events]); },
          async savepoint() {}, async rollbackAttempt() {},
        });
        state = working; return result;
      };
      const pending = tail.then(execute); tail = pending.catch(() => {}); return pending;
    },
  });
  limiter.snapshot = () => new Map([...state].map(([key, events]) => [key, [...events]]));
  return limiter;
}
