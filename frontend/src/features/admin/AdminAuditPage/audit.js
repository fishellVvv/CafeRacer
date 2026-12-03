import { authJson, AuthRequestError, isIdentifier, isObject } from "../../auth/auth.js";

const types = ["user", "membership", "establishment", "route", "event", "ride", "parking", "merchandise", "reservation", "creditMovement"];
export const operationLabels = { create: "Creación", update: "Modificación", activate: "Activación", deactivate: "Desactivación", set_role: "Asignación de rol", clear_role: "Retirada de rol", set_manager: "Asignación de establecimiento", clear_manager: "Retirada de establecimiento", confirm_membership: "Confirmación de membresía", publish: "Publicación", withdraw: "Retirada", cancel: "Cancelación", credit_increase: "Aumento de créditos", credit_decrease: "Reducción de créditos", promotional_transfer: "Transferencia promocional" };
export const resourceLabels = Object.fromEntries(types.map((type, i) => [type, ["Usuario", "Membresía", "Establecimiento", "Ruta", "Evento", "Salida", "Aparcamiento", "Producto", "Reserva", "Movimiento de créditos"][i]]));
const exact = (value, keys) => isObject(value) && Object.keys(value).sort().join(",") === [...keys].sort().join(",");
const summaryFields = ["id", "occurredAt", "operationType", "origin", "responsibleUser", "systemOrigin", "resource"];
export function validRecord(value, detail = false) {
  return exact(value, detail ? [...summaryFields, "changeSummary", "previousValues", "newValues"] : summaryFields) &&
    isIdentifier(value.id) && typeof value.occurredAt === "string" && value.occurredAt.endsWith("Z") && Number.isFinite(Date.parse(value.occurredAt)) &&
    Object.hasOwn(operationLabels, value.operationType) && exact(value.resource, ["type", "id"]) && types.includes(value.resource.type) && isIdentifier(value.resource.id) &&
    (value.origin === "human" ? value.systemOrigin === null && exact(value.responsibleUser, ["id", "name", "lastName"]) && isIdentifier(value.responsibleUser.id) && typeof value.responsibleUser.name === "string" && typeof value.responsibleUser.lastName === "string"
      : value.origin === "system" && value.responsibleUser === null && typeof value.systemOrigin === "string" && !!value.systemOrigin.trim()) &&
    (!detail || ((value.changeSummary === null || typeof value.changeSummary === "string") &&
      [value.previousValues, value.newValues].every(item => item === null || isObject(item))));
}
export const auditKey = actorId => ["private", "adminAudit", actorId];
const policy = { meta: { private: true }, staleTime: Infinity, gcTime: 0, retry: false, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false };
export const listOptions = (actorId, page, filters = {}) => ({ ...policy, queryKey: [...auditKey(actorId), "list", page, filters], queryFn: async ({ signal }) => {
  const params = new URLSearchParams({ page, pageSize: 20, ...filters });
  const { status, data } = await authJson(`/api/v1/admin/operation-records?${params}`, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !exact(data, ["items", "pagination"]) || !Array.isArray(data.items) || data.items.length > 20 || !data.items.every(item => validRecord(item, false)) ||
      !exact(data.pagination, ["page", "pageSize", "hasNextPage"]) || data.pagination.page !== page || data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
  return data;
} });
export const detailOptions = (actorId, id) => ({ ...policy, queryKey: [...auditKey(actorId), "detail", id], enabled: id !== null, queryFn: async ({ signal }) => {
  const { status, data } = await authJson(`/api/v1/admin/operation-records/${id}`, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !validRecord(data, true) || data.id !== id) throw new AuthRequestError();
  return data;
} });
