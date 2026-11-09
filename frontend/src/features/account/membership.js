import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";

export const membershipKey = userId => ["private", "membership", userId];
export const quoteKey = (userId, plan) => [...membershipKey(userId), "quote", plan];
export const planLabels = { monthly: "Mensual", quarterly: "Trimestral", semiannual: "Semestral", annual: "Anual" };
const planCodes = Object.keys(planLabels);
const hasKeys = (data, keys) => isObject(data) && Object.keys(data).sort().join(",") === keys.split(",").sort().join(",");
const isPlan = plan => planCodes.includes(plan);
const isMoney = value => typeof value === "string" && /^\d+\.\d{2}$/u.test(value) && Number.isFinite(Number(value));
const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const isInstant = value => typeof value === "string" && value.endsWith("Z") && Number.isFinite(Date.parse(value));
const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
const policy = { staleTime: Infinity, gcTime: 0, retry: false, refetchOnMount: "always",
  refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false };

function isConditions(value, nullable = false) {
  return hasKeys(value, "endDate,estimatedAmountEur,months,monthlyPriceEur,referenceDate,totalPriceEur") &&
    positiveInteger(value.months) && isMoney(value.totalPriceEur) && isMoney(value.monthlyPriceEur) &&
    (isDate(value.referenceDate) || nullable && value.referenceDate === null) &&
    (isDate(value.endDate) || nullable && value.endDate === null) &&
    (isMoney(value.estimatedAmountEur) || nullable && value.estimatedAmountEur === null);
}

function isPeriod(value) {
  return hasKeys(value, "endDate,id,plan,startDate") && isIdentifier(value.id) && isPlan(value.plan) && isDate(value.startDate) && isDate(value.endDate);
}

function isMembership(value) {
  return value === null || hasKeys(value, "active,currentPeriod,id,latestPeriod") && isIdentifier(value.id) && typeof value.active === "boolean" &&
    (value.active ? isPeriod(value.currentPeriod) : value.currentPeriod === null) && isPeriod(value.latestPeriod);
}

function isPending(value) {
  return value === null || hasKeys(value, "acceptedAt,acceptedVersion,conditions,conditionsUpdatedAt,conditionsVersion,id,plan,requestedAt,requiresAcceptance,status") &&
    isIdentifier(value.id) && isPlan(value.plan) && value.status === "pending" && isInstant(value.requestedAt) &&
    positiveInteger(value.conditionsVersion) && (value.acceptedVersion === null || positiveInteger(value.acceptedVersion)) &&
    (value.conditionsUpdatedAt === null || isInstant(value.conditionsUpdatedAt)) && (value.acceptedAt === null || isInstant(value.acceptedAt)) &&
    isConditions(value.conditions, true) && typeof value.requiresAcceptance === "boolean";
}

async function read(url, signal) {
  const result = await authJson(url, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (result.status !== 200) throw new AuthRequestError();
  return result.data;
}

async function getMembership({ signal }) {
  const data = await read("/api/v1/memberships/me", signal);
  if (!hasKeys(data, "membership,pendingRequest") || !isMembership(data.membership) || !isPending(data.pendingRequest)) throw new AuthRequestError();
  return data;
}

async function getPlans({ signal }) {
  const data = await read("/api/v1/membership-plans", signal);
  if (!hasKeys(data, "items") || !Array.isArray(data.items) || data.items.length !== 4 || !data.items.every((item, index) =>
    hasKeys(item, "code,months,monthlyPriceEur,totalPriceEur") && item.code === planCodes[index] && positiveInteger(item.months) &&
    isMoney(item.totalPriceEur) && isMoney(item.monthlyPriceEur))) throw new AuthRequestError();
  return data;
}

async function getQuote(plan, { signal }) {
  const data = await read("/api/v1/memberships/me/quote?" + new URLSearchParams({ plan }), signal);
  if (!hasKeys(data, "endDate,estimatedAmountEur,months,monthlyPriceEur,plan,referenceDate,totalPriceEur") || data.plan !== plan) throw new AuthRequestError();
  const { plan: code, ...conditions } = data;
  if (!isPlan(code) || !isConditions(conditions)) throw new AuthRequestError();
  return data;
}

export const membershipOptions = userId => ({ ...policy, meta: { private: true }, queryKey: membershipKey(userId), queryFn: getMembership });
export const plansOptions = { ...policy, queryKey: ["membershipPlans"], queryFn: getPlans };
export const quoteOptions = (userId, plan) => ({ ...policy, meta: { private: true }, staleTime: 0,
  queryKey: quoteKey(userId, plan), queryFn: context => getQuote(plan, context), enabled: Boolean(plan) });

export async function saveMembershipRequest(pending, quote, { csrfToken, signal }) {
  const { plan, ...acceptedConditions } = quote;
  const body = { plan, acceptedConditions };
  if (pending) body.conditionsVersion = pending.conditionsVersion;
  const { status, data } = await authJson("/api/v1/membership-requests" + (pending ? "/" + pending.id : ""), {
    method: pending ? "PATCH" : "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify(body),
  }, { mutation: true });
  signal.throwIfAborted();
  if (status !== (pending ? 200 : 201) || !data || !isPending(data) || data.requiresAcceptance ||
      data.plan !== plan || !isConditions(data.conditions) || data.acceptedAt === null || data.acceptedVersion !== data.conditionsVersion ||
      pending && (data.id !== pending.id || data.conditionsVersion <= pending.conditionsVersion) ||
      Object.entries(acceptedConditions).some(([key, value]) => data.conditions[key] !== value)) {
    throw new AuthRequestError(undefined, { uncertain: true });
  }
  return data;
}
