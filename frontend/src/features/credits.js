import { authJson, AuthRequestError, isIdentifier, isObject } from "./auth/auth.js";

export const creditsKey = userId => ["private", "credits", userId];
export const balanceKey = userId => [...creditsKey(userId), "balance"];
export const movementsKey = (userId, page) => [...creditsKey(userId), "movements", page];
export const promotionalCreditsKey = (userId, establishmentId) => ["private", "promotional-credits", userId, establishmentId];
export const adminCreditsKey = (actorId, target) => ["private", "adminCredits", actorId, target.kind, target.id];
export const operationLabels = {
  membership_allocation: "Asignación por membresía", admin_increase: "Incremento administrativo",
  admin_decrease: "Reducción administrativa", promotional_transfer: "Transferencia promocional",
  reservation_consumption: "Consumo de reserva", reservation_refund: "Devolución de reserva",
};
const policy = { meta: { private: true }, staleTime: Infinity, gcTime: 0, retry: false,
  refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false };
const nonnegativeInteger = value => Number.isSafeInteger(value) && value >= 0;

async function getBalance(url, { signal }) {
  const { status, data } = await authJson(url, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !isObject(data) || Object.keys(data).join(",") !== "balance" || !nonnegativeInteger(data.balance)) throw new AuthRequestError();
  return data;
}

export function isCreditMovement(item) {
  return isObject(item) && isIdentifier(item.id) && typeof item.occurredAt === "string" &&
    item.occurredAt.endsWith("Z") && Number.isFinite(Date.parse(item.occurredAt)) &&
    typeof item.concept === "string" && !!item.concept.trim() && Object.hasOwn(operationLabels, item.operationType) &&
    ["credit", "debit"].includes(item.direction) && Number.isSafeInteger(item.amount) && item.amount > 0 &&
    nonnegativeInteger(item.balanceAfter) && ["human", "system"].includes(item.origin);
}

async function getMovements(url, page, { signal }) {
  const { status, data } = await authJson(`${url}/movements?page=${page}&pageSize=20`, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !isObject(data) || !Array.isArray(data.items) || data.items.length > 20 ||
    !data.items.every(isCreditMovement) || !isObject(data.pagination) || data.pagination.page !== page ||
    data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
  return data;
}

export const balanceOptions = userId => ({ ...policy, queryKey: balanceKey(userId), queryFn: context => getBalance("/api/v1/credits/me", context) });
export const movementsOptions = (userId, page) => ({ ...policy, queryKey: movementsKey(userId, page), queryFn: context => getMovements("/api/v1/credits/me", page, context) });
export const promotionalBalanceOptions = (userId, establishmentId) => ({ ...policy,
  queryKey: [...promotionalCreditsKey(userId, establishmentId), "balance"],
  queryFn: context => getBalance(`/api/v1/establishments/${establishmentId}/credits`, context) });
export const promotionalMovementsOptions = (userId, establishmentId, page) => ({ ...policy,
  queryKey: [...promotionalCreditsKey(userId, establishmentId), "movements", page],
  queryFn: context => getMovements(`/api/v1/establishments/${establishmentId}/credits`, page, context) });

const adminAccountUrl = target => target.kind === "user" ? `/api/v1/admin/users/${target.id}/credits` : `/api/v1/establishments/${target.id}/credits`;
export const adminBalanceOptions = (actorId, target) => ({ ...policy, queryKey: [...adminCreditsKey(actorId, target), "balance"],
  queryFn: context => getBalance(adminAccountUrl(target), context) });
export const adminMovementsOptions = (actorId, target, page) => ({ ...policy, queryKey: [...adminCreditsKey(actorId, target), "movements", page],
  queryFn: context => getMovements(adminAccountUrl(target), page, context) });
