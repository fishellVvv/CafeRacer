import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";
import { isRouteSummary, cleanRouteSummary, parseRouteDetail } from "../routes/routes.js";

const keys = ["id", "name", "shortDescription", "geographicArea", "approximateDistanceKm", "estimatedDurationMinutes", "difficulty", "routeType", "offroadPercentage", "hasGpx", "publicationStatus", "originEstablishmentId", "responsibleEstablishmentId"];
const exact = (value, fields) => isObject(value) && Object.keys(value).sort().join(",") === [...fields].sort().join(",");
const valid = (value, detail, origin) => exact(value, detail ? [...keys, "fullDescription", "points"] : keys) &&
  isRouteSummary(value) && ["unpublished", "published", "withdrawn"].includes(value.publicationStatus) &&
  (origin === undefined ? (value.originEstablishmentId === null || isIdentifier(value.originEstablishmentId)) : value.originEstablishmentId === origin) &&
  (value.responsibleEstablishmentId === null || (isIdentifier(value.originEstablishmentId) && value.responsibleEstablishmentId === value.originEstablishmentId));
function parse(value, detail, origin, expectedId) {
  if (!valid(value, detail, origin)) throw new AuthRequestError();
  const basic = detail ? parseRouteDetail(value, expectedId) : cleanRouteSummary(value);
  return { ...basic, publicationStatus: value.publicationStatus, originEstablishmentId: value.originEstablishmentId,
    responsibleEstablishmentId: value.responsibleEstablishmentId };
}
const base = id => id === null ? "/api/v1/admin/routes" : `/api/v1/establishments/${id}/routes`;
export const routesKey = (actor, id) => ["private", "managed-routes", actor, id];
const options = { meta: { private: true }, staleTime: 0, gcTime: 0, retry: false, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false };
export function listOptions(actor, id) {
  return { ...options, queryKey: routesKey(actor, id), queryFn: async ({ signal }) => {
    const { status, data } = await authJson(base(id), { signal, headers: { Accept: "application/json" } });
    if (status !== 200 || !exact(data, ["items"]) || !Array.isArray(data.items)) throw new AuthRequestError();
    const seen = new Set();
    return data.items.map(item => { const route = parse(item, false, id === null ? undefined : id); if (seen.has(route.id)) throw new AuthRequestError(); seen.add(route.id); return route; });
  } };
}
export function detailOptions(actor, id, routeId) {
  return { ...options, enabled: isIdentifier(routeId), queryKey: [...routesKey(actor, id), routeId], queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`${base(id)}/${routeId}`, { signal, headers: { Accept: "application/json" } });
    if (status !== 200) throw new AuthRequestError();
    return parse(data, true, id === null ? undefined : id, routeId);
  } };
}
export async function createManagedRoute(id, values, { signal, csrfToken }) {
  const { status, data } = await authJson(base(id), { method: "POST", signal, headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(values) }, { mutation: true });
  try { if (status !== 201) throw new Error(); return parse(data, true, id); }
  catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}

export async function editManagedRoute(id, routeId, changes, { signal, csrfToken }) {
  const { status, data } = await authJson(`${base(id)}/${routeId}`, { method: "PATCH", signal, headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(changes) }, { mutation: true, fieldMessages: Object.fromEntries(["name", "difficulty", "routeType", "shortDescription", "fullDescription", "geographicArea", "approximateDistanceKm", "estimatedDurationMinutes", "offroadPercentage"].map(field => [field, "Revisa este campo."])) });
  try { if (status !== 200) throw new Error(); return parse(data, true, id === null ? undefined : id, routeId); }
  catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}

export async function changeRoutePublication(routeId, action, { signal, csrfToken }) {
  if (!["publish", "withdraw"].includes(action)) throw new TypeError("Acción no válida.");
  const { status, data } = await authJson(`/api/v1/admin/routes/${routeId}/${action}`, { method: "POST", signal,
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken } }, { mutation: true });
  try { if (status !== 200) throw new Error(); return parse(data, true, undefined, routeId); }
  catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}

export async function associateRouteGpx(routeId, upload, { signal, csrfToken }) {
  const { status, data } = await authJson(`/api/v1/routes/${routeId}/gpx`, { method: "PUT", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken, "X-Association-Proof": upload.associationProof },
    body: JSON.stringify({ fileId: upload.fileId }) }, { mutation: true });
  try {
    if (status !== 200) throw new Error(); const route = parse(data, true, undefined, routeId);
    if (!route.hasGpx) throw new Error(); return route;
  } catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}

export async function saveRoutePoints(routeId, points, { signal, csrfToken }) {
  const fields = ["sortOrder", "role", "name", "latitude", "longitude", "establishmentId", "id"];
  const fieldMessages = Object.fromEntries(points.flatMap((_, index) => fields.map(field => [`points/${index}/${field}`, "Revisa este campo."])));
  const { status, data } = await authJson(`/api/v1/routes/${routeId}/points`, { method: "PUT", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ points }) }, { mutation: true, fieldMessages });
  try {
    if (status !== 200 || !exact(data, ["items"]) || !Array.isArray(data.items)) throw new Error();
    let last = -Infinity; const seen = new Set();
    return data.items.map(item => {
      if (!exact(item, fields) || !isIdentifier(item.id) || seen.has(item.id) || !Number.isInteger(item.sortOrder) || item.sortOrder <= last ||
        item.sortOrder < -2147483648 || item.sortOrder > 2147483647 || !["departure", "intermediate", "arrival"].includes(item.role) ||
        !(item.name === null || (typeof item.name === "string" && item.name.trim())) ||
        !Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90 || !Number.isFinite(item.longitude) || Math.abs(item.longitude) > 180 ||
        !(item.establishmentId === null || isIdentifier(item.establishmentId))) throw new Error();
      seen.add(item.id); last = item.sortOrder; return { ...item };
    });
  } catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}
