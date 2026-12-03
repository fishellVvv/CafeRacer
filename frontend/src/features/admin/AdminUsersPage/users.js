import { authJson, AuthRequestError, isIdentifier, isObject, validateContact } from "../../auth/auth.js";

export const roleLabels = { "": "Sin rol administrativo", establishment_manager: "Gestor de establecimiento", general_administrator: "Administrador general" };
export const administrationMessages = { administrativeRole: "Selecciona un rol administrativo válido.",
  managedEstablishmentId: "Introduce un identificador decimal válido de un establecimiento existente, o deja el campo vacío." };
export const usersKey = actorId => ["private", "adminUsers", actorId];
export const listsKey = actorId => [...usersKey(actorId), "list"];
export const listKey = (actorId, page, filters = {}) => Object.keys(filters).length
  ? [...listsKey(actorId), page, filters]
  : [...listsKey(actorId), page];
export const detailKey = (actorId, id) => [...usersKey(actorId), "detail", id];
const queryPolicy = { meta: { private: true }, staleTime: Infinity, gcTime: 0, retry: false,
  refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false };

function isAdminUser(data) {
  return isObject(data) && Object.keys(data).sort().join(",") === "active,administrativeRole,email,id,lastName,managedEstablishmentId,name,phone" &&
    isIdentifier(data.id) && !Object.keys(validateContact(data)).length && typeof data.email === "string" && !!data.email.trim() &&
    typeof data.active === "boolean" && [null, "establishment_manager", "general_administrator"].includes(data.administrativeRole) &&
    (data.managedEstablishmentId === null || (data.administrativeRole === "establishment_manager" && isIdentifier(data.managedEstablishmentId)));
}

export function validateAdministration(values) {
  const errors = {};
  if (![null, "establishment_manager", "general_administrator"].includes(values.administrativeRole)) errors.administrativeRole = administrationMessages.administrativeRole;
  if (values.managedEstablishmentId !== null &&
    (values.administrativeRole !== "establishment_manager" || !isIdentifier(values.managedEstablishmentId))) errors.managedEstablishmentId = administrationMessages.managedEstablishmentId;
  return errors;
}

async function getUsers(page, filters, { signal }) {
  const params = new URLSearchParams({ page, pageSize: 20, ...filters });
  const { status, data } = await authJson(`/api/v1/admin/users?${params}`, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "items,pagination" ||
    !Array.isArray(data.items) || data.items.length > 20 || !data.items.every(isAdminUser) || !isObject(data.pagination) ||
    Object.keys(data.pagination).sort().join(",") !== "hasNextPage,page,pageSize" || data.pagination.page !== page ||
    data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
  return data;
}

export async function getUser(id, { signal }) {
  const { status, data } = await authJson(`/api/v1/admin/users/${id}`, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !isAdminUser(data) || data.id !== id) throw new AuthRequestError();
  return data;
}

export const listOptions = (actorId, page, filters = {}) => ({
  ...queryPolicy, queryKey: listKey(actorId, page, filters), queryFn: context => getUsers(page, filters, context),
});
export const detailOptions = (actorId, id) => ({ ...queryPolicy, queryKey: detailKey(actorId, id), queryFn: context => getUser(id, context) });

export async function updateAdministration(id, changes, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/admin/users/${id}/administration`, { method: "PATCH", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ administrativeRole: changes.administrativeRole, managedEstablishmentId: changes.managedEstablishmentId }),
  }, { mutation: true, fieldMessages: administrationMessages });
  signal.throwIfAborted();
  if (status !== 200 || !isAdminUser(data) || data.id !== id || data.administrativeRole !== changes.administrativeRole ||
    data.managedEstablishmentId !== changes.managedEstablishmentId) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export async function activateAccount(id, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/admin/users/${id}/activate`, { method: "POST", signal,
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken },
  }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !isAdminUser(data) || data.id !== id || !data.active) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export async function deactivateAccount(id, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/admin/users/${id}/deactivate`, { method: "POST", signal,
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken },
  }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !isAdminUser(data) || data.id !== id || data.active) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}
