import { isIdentifier, isObject } from "./auth/auth.js";

export const planLabels = { monthly: "Mensual", quarterly: "Trimestral", semiannual: "Semestral", annual: "Anual" };
export const membershipMoney = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const calendar = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" });
export const formatMembershipDate = date => calendar.format(new Date(date + "T00:00:00Z"));
export const planCodes = Object.keys(planLabels);
export const hasKeys = (data, keys) => isObject(data) && Object.keys(data).sort().join(",") === keys.split(",").sort().join(",");
export const isPlan = plan => planCodes.includes(plan);
export const isMoney = value => typeof value === "string" && /^\d+\.\d{2}$/u.test(value) && Number.isFinite(Number(value));
export const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const isInstant = value => typeof value === "string" && value.endsWith("Z") && Number.isFinite(Date.parse(value));
export const positiveInteger = value => Number.isSafeInteger(value) && value > 0;

export function isConditions(value, nullable = false) {
  return hasKeys(value, "endDate,estimatedAmountEur,months,monthlyPriceEur,referenceDate,totalPriceEur") &&
    positiveInteger(value.months) && isMoney(value.totalPriceEur) && isMoney(value.monthlyPriceEur) &&
    (isDate(value.referenceDate) || nullable && value.referenceDate === null) &&
    (isDate(value.endDate) || nullable && value.endDate === null) &&
    (isMoney(value.estimatedAmountEur) || nullable && value.estimatedAmountEur === null);
}

function isPeriod(value) {
  return hasKeys(value, "endDate,id,plan,startDate") && isIdentifier(value.id) && isPlan(value.plan) && isDate(value.startDate) && isDate(value.endDate);
}

export function isMembership(value) {
  return value === null || hasKeys(value, "active,currentPeriod,id,latestPeriod") && isIdentifier(value.id) && typeof value.active === "boolean" &&
    (value.active ? isPeriod(value.currentPeriod) : value.currentPeriod === null) && isPeriod(value.latestPeriod);
}

export function isPending(value) {
  return value === null || hasKeys(value, "acceptedAt,acceptedVersion,conditions,conditionsUpdatedAt,conditionsVersion,id,plan,requestedAt,requiresAcceptance,status") &&
    isIdentifier(value.id) && isPlan(value.plan) && value.status === "pending" && isInstant(value.requestedAt) &&
    positiveInteger(value.conditionsVersion) && (value.acceptedVersion === null || positiveInteger(value.acceptedVersion)) &&
    (value.conditionsUpdatedAt === null || isInstant(value.conditionsUpdatedAt)) && (value.acceptedAt === null || isInstant(value.acceptedAt)) &&
    isConditions(value.conditions, true) && typeof value.requiresAcceptance === "boolean";
}
