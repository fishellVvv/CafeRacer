import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";

export const creditsKey = userId => ["private", "credits", userId];
export const balanceKey = userId => [...creditsKey(userId), "balance"];
export const movementsKey = (userId, page) => [...creditsKey(userId), "movements", page];
export const operationLabels = {
  membership_allocation: "Asignación por membresía", admin_increase: "Incremento administrativo",
  admin_decrease: "Reducción administrativa", promotional_transfer: "Transferencia promocional",
  reservation_consumption: "Consumo de reserva", reservation_refund: "Devolución de reserva",
};
const policy = { meta: { private: true }, staleTime: Infinity, gcTime: 0, retry: false,
  refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false };
const nonnegativeInteger = value => Number.isSafeInteger(value) && value >= 0;

async function getBalance({ signal }) {
  const { status, data } = await authJson("/api/v1/credits/me", { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !isObject(data) || Object.keys(data).join(",") !== "balance" || !nonnegativeInteger(data.balance)) throw new AuthRequestError();
  return data;
}

function isMovement(item) {
  return isObject(item) && isIdentifier(item.id) && typeof item.occurredAt === "string" &&
    item.occurredAt.endsWith("Z") && Number.isFinite(Date.parse(item.occurredAt)) &&
    typeof item.concept === "string" && !!item.concept.trim() && Object.hasOwn(operationLabels, item.operationType) &&
    ["credit", "debit"].includes(item.direction) && Number.isSafeInteger(item.amount) && item.amount > 0 &&
    nonnegativeInteger(item.balanceAfter) && ["human", "system"].includes(item.origin);
}

async function getMovements(page, { signal }) {
  const { status, data } = await authJson(`/api/v1/credits/me/movements?page=${page}&pageSize=20`, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !isObject(data) || !Array.isArray(data.items) || data.items.length > 20 ||
    !data.items.every(isMovement) || !isObject(data.pagination) || data.pagination.page !== page ||
    data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
  return data;
}

export const balanceOptions = userId => ({ ...policy, queryKey: balanceKey(userId), queryFn: getBalance });
export const movementsOptions = (userId, page) => ({ ...policy, queryKey: movementsKey(userId, page), queryFn: context => getMovements(page, context) });
