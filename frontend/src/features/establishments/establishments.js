const maximumId = "9223372036854775807";
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.trim() !== "";
const nullableText = (value) => value === null || isText(value);

function isIdentifier(value) {
  return typeof value === "string" && value !== "" && !/\D/u.test(value) &&
    !value.startsWith("0") && (value.length < maximumId.length ||
      (value.length === maximumId.length && value <= maximumId));
}

function isEstablishment(item) {
  return isObject(item) && isIdentifier(item.id) && isText(item.tradeName) && isText(item.address) &&
    nullableText(item.description) &&
    Number.isFinite(item.latitude) && Math.abs(item.latitude) <= 90 &&
    Number.isFinite(item.longitude) && Math.abs(item.longitude) <= 180;
}

function isServiceSummary(service) {
  return isObject(service) && isIdentifier(service.id) &&
    isObject(service.type) && isIdentifier(service.type.id) && isText(service.type.name) &&
    typeof service.available === "boolean";
}

function isServiceDetail(service) {
  return isServiceSummary(service) && nullableText(service.name) && nullableText(service.description);
}

function hasValidServices(services, validateService) {
  if (!Array.isArray(services)) return false;
  const ids = new Set();
  return services.every((service) => {
    if (!validateService(service) || ids.has(service.id)) return false;
    ids.add(service.id);
    return true;
  });
}

function toServiceSummary({ id, type, available }) {
  return { id, type: { id: type.id, name: type.name }, available };
}

function toEstablishment({ id, tradeName, address, latitude, longitude, description }) {
  return { id, tradeName, address, latitude, longitude, description };
}

async function readJson(url, signal, failureMessage) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
  });
  const mediaType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();

  if (!response.ok) {
    const error = new Error(failureMessage);
    error.status = response.status;
    if (mediaType === "application/problem+json") {
      try {
        const problem = await response.json();
        if (isObject(problem) && isText(problem.type) && isText(problem.title) &&
          problem.status === response.status && isText(problem.detail)) error.name = "ApiProblemError";
      } catch (parseError) {
        if (parseError.name === "AbortError") throw parseError;
        // Keep the authoritative HTTP status even if the error body is malformed.
      }
      // Never forward server titles, details or extensions to the interface.
    }
    throw error;
  }

  if (mediaType !== "application/json") throw new Error("Respuesta de la API no válida.");
  return response.json();
}

export async function getEstablishments({ signal }) {
  const data = await readJson("/api/v1/establishments", signal,
    "No se ha podido cargar el listado de establecimientos.");
  const ids = new Set();
  if (!isObject(data) || !Array.isArray(data.items) || !data.items.every((item) => {
    if (!isEstablishment(item) || ids.has(item.id) || !hasValidServices(item.services, isServiceSummary)) return false;
    ids.add(item.id);
    return true;
  })) throw new Error("Respuesta de la API no válida.");

  return { items: data.items.map(item => ({
    ...toEstablishment(item),
    services: item.services.map(toServiceSummary),
  })) };
}

export async function getEstablishment(id, { signal }) {
  if (typeof id !== "string") throw new TypeError("El identificador debe conservarse como texto.");
  const data = await readJson(`/api/v1/establishments/${encodeURIComponent(id)}`, signal,
    "No se ha podido cargar la ficha del establecimiento.");
  const optionalFields = ["openingHours", "contactPhone", "contactEmail", "operationalNotices"];
  if (!isEstablishment(data) || data.id !== id || !optionalFields.every(field => nullableText(data[field])) ||
    !hasValidServices(data.services, isServiceDetail)) throw new Error("Respuesta de la API no válida.");

  return {
    ...toEstablishment(data),
    ...Object.fromEntries(optionalFields.map(field => [field, data[field]])),
    services: data.services.map(service => ({
      ...toServiceSummary(service), name: service.name, description: service.description,
    })),
  };
}
