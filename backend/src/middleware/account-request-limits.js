import { errorStatus } from "./error-handler.js";

export function accountRequestLimits(limiter) {
  return (req, _res, next) => {
    const path = req.originalUrl.split("?")[0];
    const kind = req.method === "POST" && (/^\/api\/v1\/users\/?$/i.test(path) ? "registration"
      : /^\/api\/v1\/auth\/login\/?$/i.test(path) ? "login" : null);
    if (kind) req.runAccountRequest = action => {
      req.accountLimitHandled = true;
      return limiter.run(kind, req.ip, req.body?.email, action);
    };
    if (req.method === "GET" && /^\/api\/v1\/establishments\/[^/?]+\/credits\/recipients\/?$/iu.test(path)) {
      req.runRecipientLookup = action => limiter.run("recipientLookup", req.ip, req.session?.user?.id, action);
    }
    next();
  };
}

export async function accountRequestLimitErrors(error, req, res, next) {
  if (req.runAccountRequest && !req.accountLimitHandled && !res.headersSent && errorStatus(error) < 500) {
    try { await req.runAccountRequest(async () => { throw error; }); }
    catch (failure) { return next(failure); }
  }
  next(error);
}
