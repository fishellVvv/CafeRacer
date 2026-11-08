import { HttpError } from "../http/http-error.js";
import { errorStatus } from "../middleware/error-handler.js";
import { requestLimitRepository } from "./request-limits.repository.js";

const minute = 60 * 1000;
export const requestLimitPolicies = Object.freeze({
  registration: [
    { counter: "registration_success_ip", subject: "ip", limit: 20, window: 60 * minute, outcome: "success" },
    { counter: "registration_failure_ip", subject: "ip", limit: 10, window: 60 * minute, outcome: "failure" },
  ],
  login: [
    { counter: "login_failure_ip", subject: "ip", limit: 30, window: 15 * minute, outcome: "failure" },
    { counter: "login_failure_email", subject: "email", limit: 10, window: 15 * minute, outcome: "failure" },
  ],
});

export class RequestLimitError extends HttpError {
  constructor() { super(429, "Se ha superado el límite de solicitudes. Inténtalo más tarde."); }
}

export function createRequestLimiter(repository = requestLimitRepository()) {
  return {
    async run(kind, ip, email, action) {
      // Unknown/malformed destinations do not share an invented email bucket.
      email = typeof email === "string" && email.trim() && !email.includes("\0") ? email.trim() : null;
      const result = await repository.transaction(async transaction => {
        const { buckets, now } = await transaction.lock(requestLimitPolicies[kind], ip, email);
        for (const bucket of buckets) {
          bucket.events = bucket.events.filter(time => time.getTime() > now.getTime() - bucket.window);
        }
        if (buckets.some(bucket => bucket.events.length >= bucket.limit)) throw new RequestLimitError();
        await transaction.savepoint();
        let value, failure;
        try { value = await action(transaction.client); }
        catch (error) {
          await transaction.rollbackAttempt();
          const status = errorStatus(error);
          const counted = kind === "registration" ? status >= 400 && status < 500 : status === 401;
          if (!counted) throw error;
          failure = error;
        }
        for (const bucket of buckets) {
          const consume = bucket.outcome === (failure ? "failure" : "success");
          await transaction.save(bucket, consume ? [...bucket.events, now] : bucket.events);
        }
        return { value, failure };
      });
      if (result.failure) throw result.failure;
      return result.value;
    },
  };
}
