import { authJson, AuthRequestError, isObject, isIdentifier } from "./auth.js";

export const sessionKey = ["auth", "session"];
export const anonymousSession = { authenticated: false, user: null };

export function isSessionUser(user) {
  return isObject(user) && Object.keys(user).sort().join(",") === "administrativeRole,id,managedEstablishmentId,name" &&
    isIdentifier(user.id) && typeof user.name === "string" && user.name.trim() !== "" &&
    [null, "establishment_manager", "general_administrator"].includes(user.administrativeRole) &&
    (user.managedEstablishmentId === null || (user.administrativeRole === "establishment_manager" && isIdentifier(user.managedEstablishmentId)));
}

export async function getSession({ signal }) {
  const { status, data } = await authJson("/api/v1/auth/session", { signal, headers: { Accept: "application/json" } });
  if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "authenticated,user" ||
      typeof data.authenticated !== "boolean" || (data.authenticated ? !isSessionUser(data.user) : data.user !== null)) throw new AuthRequestError();
  return data.authenticated ? { authenticated: true, user: { id: data.user.id, name: data.user.name,
    administrativeRole: data.user.administrativeRole, managedEstablishmentId: data.user.managedEstablishmentId } } : anonymousSession;
}

const isSessionQuery = query => query.queryKey.length === 2 && query.queryKey[0] === "auth" && query.queryKey[1] === "session";
function isPrivateQuery(query) {
  if (isSessionQuery(query)) return false;
  if (query.meta?.private === true) return true;
  const [area, operation] = query.queryKey;
  // Retain only the public queries actually implemented. Unknown future keys fail closed.
  return !((area === "diagnostics" && operation === "health" && query.queryKey.length === 2) ||
    (area === "establishments" && ((operation === "list" && query.queryKey.length === 2) ||
      (operation === "detail" && query.queryKey.length === 3))) ||
    (area === "routes" && ((operation === "list" && query.queryKey.length === 2) ||
      (operation === "detail" && query.queryKey.length === 3))) ||
    (area === "activities" && ((operation === "list" && query.queryKey.length === 3 &&
      ["all", "events", "rides"].includes(query.queryKey[2])) ||
      (["event", "ride"].includes(operation) && query.queryKey.length === 3))) ||
    (area === "merchandise" && ((operation === "list" && query.queryKey.length === 4) ||
      (operation === "detail" && query.queryKey.length === 3))));
}

async function clearPrivateQueries(client) {
  const targets = new Set(client.getQueryCache().findAll({ predicate: isPrivateQuery }));
  const predicate = query => targets.has(query);
  await client.cancelQueries({ predicate });
  client.removeQueries({ predicate });
  client.getMutationCache().clear();
}

export async function replaceSession(client, value = null, { expected } = {}) {
  // null is an internal unknown state, never a claim that logout succeeded.
  const current = () => expected === undefined || client.getQueryData(sessionKey) === expected;
  if (!current()) return false;
  await client.cancelQueries({ queryKey: sessionKey, exact: true });
  if (!current()) return false;
  await clearPrivateQueries(client);
  if (!current()) return false;
  client.setQueryData(sessionKey, value);
  return true;
}

export function sessionOptions(client) {
  return {
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      const next = await getSession({ signal });
      if (signal.aborted) throw new DOMException("Session request cancelled", "AbortError");
      const previous = client.getQueryData(sessionKey);
      if (!next.authenticated || (previous?.authenticated && ["id", "administrativeRole", "managedEstablishmentId"]
        .some(field => previous.user[field] !== next.user[field]))) await clearPrivateQueries(client);
      if (signal.aborted) throw new DOMException("Session request cancelled", "AbortError");
      return next;
    },
    staleTime: Infinity, gcTime: 0, retry: false,
    refetchOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false,
  };
}

export async function refreshSession(client, { signal } = {}) {
  signal?.throwIfAborted();
  await client.cancelQueries({ queryKey: sessionKey, exact: true });
  signal?.throwIfAborted();
  await client.invalidateQueries({ queryKey: sessionKey, exact: true, refetchType: "none" });
  signal?.throwIfAborted();
  const options = sessionOptions(client);
  return client.fetchQuery({ ...options, queryFn: context => options.queryFn({ ...context,
    signal: signal ? AbortSignal.any([signal, context.signal]) : context.signal }) });
}

export async function logoutSession({ csrfToken, signal }) {
  const { status } = await authJson("/api/v1/auth/logout", { method: "POST", signal,
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken } }, { mutation: true, empty: true });
  if (status !== 204) throw new AuthRequestError(undefined, { uncertain: true });
}
