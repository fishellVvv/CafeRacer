const maxId = "9223372036854775807";
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const text = value => typeof value === "string" && value.trim() !== "";
const nullableText = value => value === null || text(value);
const id = value => typeof value === "string" && /^[1-9][0-9]*$/u.test(value) &&
  (value.length < maxId.length || (value.length === maxId.length && value <= maxId));
const nullableNumber = (value, min, max) => value === null ||
  (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max);

export function isRouteSummary(value) {
  return object(value) && id(value.id) && text(value.name) && nullableText(value.shortDescription) &&
    nullableText(value.geographicArea) && nullableNumber(value.approximateDistanceKm, 0, 99999999.99) &&
    (value.estimatedDurationMinutes === null || (Number.isInteger(value.estimatedDurationMinutes) &&
      value.estimatedDurationMinutes > 0 && value.estimatedDurationMinutes <= 2147483647)) &&
    ["easy", "medium", "difficult"].includes(value.difficulty) && ["linear", "circular"].includes(value.routeType) &&
    nullableNumber(value.offroadPercentage, 0, 100) && typeof value.hasGpx === "boolean";
}

export function cleanRouteSummary(value) {
  const { id, name, shortDescription, geographicArea, approximateDistanceKm, estimatedDurationMinutes,
    difficulty, routeType, offroadPercentage, hasGpx } = value;
  return { id, name, shortDescription, geographicArea, approximateDistanceKm, estimatedDurationMinutes,
    difficulty, routeType, offroadPercentage, hasGpx };
}

async function readJson(url, signal) {
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal });
  if (!response.ok) {
    const error = new Error("No se ha podido cargar la información de rutas.");
    error.status = response.status;
    throw error;
  }
  if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new Error("Respuesta de la API no válida.");
  }
  return response.json();
}

export async function getRoutes({ signal }) {
  const data = await readJson("/api/v1/routes", signal);
  const seen = new Set();
  if (!object(data) || !Array.isArray(data.items) || !data.items.every(item => {
    if (!isRouteSummary(item) || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  })) throw new Error("Respuesta de la API no válida.");
  return { items: data.items.map(cleanRouteSummary) };
}

export async function getRoute(routeId, { signal }) {
  if (typeof routeId !== "string") throw new TypeError("El identificador debe conservarse como texto.");
  const data = await readJson(`/api/v1/routes/${encodeURIComponent(routeId)}`, signal);
  return parseRouteDetail(data, routeId);
}

export function parseRouteDetail(data, expectedId) {
  const seen = new Set();
  let previous = -Infinity;
  if (!isRouteSummary(data) || (expectedId !== undefined && data.id !== expectedId) || !nullableText(data.fullDescription) ||
    !Array.isArray(data.points) || !data.points.every(point => {
      if (!object(point) || !id(point.id) || seen.has(point.id) ||
        !Number.isInteger(point.sortOrder) || point.sortOrder < -2147483648 || point.sortOrder > 2147483647 ||
        point.sortOrder <= previous || !["departure", "intermediate", "arrival"].includes(point.role) ||
        !nullableText(point.name) || !nullableNumber(point.latitude, -90, 90) || point.latitude === null ||
        !nullableNumber(point.longitude, -180, 180) || point.longitude === null ||
        !(point.establishmentId === null || id(point.establishmentId))) return false;
      seen.add(point.id); previous = point.sortOrder;
      return true;
    })) throw new Error("Respuesta de la API no válida.");
  return { ...cleanRouteSummary(data), fullDescription: data.fullDescription, points: data.points.map(point => ({
    id: point.id, sortOrder: point.sortOrder, role: point.role, name: point.name,
    latitude: point.latitude, longitude: point.longitude, establishmentId: point.establishmentId,
  })) };
}
