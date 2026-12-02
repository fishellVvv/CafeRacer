import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";

export const parkingKey = actorId => ["private", "parking", actorId];
const policy = { meta: { private: true }, staleTime: 0, gcTime: 0, retry: false,
  refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false };
const base = id => `/api/v1/establishments/${id}/parking-blocks`;
const integer = value => Number.isInteger(value) && value >= 0 && value <= 2147483647;
const instant = value => typeof value === "string" && value.endsWith("Z") && Number.isFinite(Date.parse(value));
export const parkingMessages = { startsAt: "Introduce una fecha y hora de inicio válidas.", endsAt: "Introduce una fecha y hora de fin posteriores al inicio.",
  capacity: "La capacidad debe ser un número entero mayor que cero.", creditCost: "El coste debe ser un número entero mayor o igual que cero.",
  establishmentId: "Selecciona un establecimiento de destino válido." };

export function isParkingBlock(block) {
  return isObject(block) && Object.keys(block).sort().join(",") === "acceptingReservations,availablePlaces,cancelled,capacity,creditCost,endsAt,establishmentId,id,startsAt" &&
    isIdentifier(block.id) && isIdentifier(block.establishmentId) && instant(block.startsAt) && instant(block.endsAt) &&
    integer(block.capacity) && block.capacity > 0 && integer(block.creditCost) && integer(block.availablePlaces) && block.availablePlaces <= block.capacity &&
    typeof block.cancelled === "boolean" && typeof block.acceptingReservations === "boolean";
}

async function readBlocks(url, establishmentId, { signal }) {
  const { status, data } = await authJson(url, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !isObject(data) || Object.keys(data).join(",") !== "items" || !Array.isArray(data.items) ||
      !data.items.every(item => isParkingBlock(item) && item.establishmentId === establishmentId)) throw new AuthRequestError();
  return data;
}
export const blocksOptions = (actorId, id) => ({ ...policy, queryKey: [...parkingKey(actorId), "blocks", id],
  queryFn: context => readBlocks(base(id), id, context) });
export const availabilityOptions = (actorId, id, date) => ({ ...policy, queryKey: [...parkingKey(actorId), "availability", id, date],
  queryFn: context => readBlocks(`/api/v1/establishments/${id}/parking-availability?` + new URLSearchParams({ date }), id, context) });
export const blockOptions = (actorId, id, blockId) => ({ ...policy, queryKey: [...parkingKey(actorId), "detail", id, blockId],
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`${base(id)}/${blockId}`, { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isParkingBlock(data) || data.id !== blockId || data.establishmentId !== id) throw new AuthRequestError();
    return data;
  } });

export async function saveBlock(id, blockId, changes, { csrfToken, signal }) {
  const { status, data } = await authJson(base(id) + (blockId ? `/${blockId}` : ""), { method: blockId ? "PATCH" : "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(changes),
  }, { mutation: true, fieldMessages: parkingMessages });
  signal.throwIfAborted();
  if (status !== (blockId ? 200 : 201) || !isParkingBlock(data) || (blockId && data.id !== blockId) ||
      data.establishmentId !== (changes.establishmentId ?? id)) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export function preselectedEstablishment(search) {
  const values = new URLSearchParams(search).getAll("establecimiento");
  return values.length === 1 && isIdentifier(values[0]) ? values[0] : "";
}

export async function cancelBlock(establishmentId, blockId, { csrfToken, signal }) {
  const { status, data } = await authJson(`${base(establishmentId)}/${blockId}/cancel`, {
    method: "POST", signal, headers: { Accept: "application/json", "X-CSRF-Token": csrfToken },
  }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !isParkingBlock(data) || data.id !== blockId || data.establishmentId !== establishmentId ||
      !data.cancelled || data.acceptingReservations) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}
