const maximumId = "9223372036854775807";
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.trim() !== "";

function isIdentifier(value) {
  return typeof value === "string" && value !== "" && !/\D/u.test(value) &&
    !value.startsWith("0") && (value.length < maximumId.length ||
      (value.length === maximumId.length && value <= maximumId));
}

export async function getEstablishments({ signal }) {
  const response = await fetch("/api/v1/establishments", {
    headers: { Accept: "application/json" },
    signal,
  });
  const mediaType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();

  if (!response.ok) {
    const error = new Error("No se ha podido cargar el listado de establecimientos.");
    if (mediaType === "application/problem+json") {
      const problem = await response.json();
      if (isObject(problem) && isText(problem.type) && isText(problem.title) &&
        problem.status === response.status && isText(problem.detail)) {
        error.name = "ApiProblemError";
      }
      // Never forward server titles, details or extensions to the interface.
    }
    throw error;
  }

  if (mediaType !== "application/json") throw new Error("Respuesta de la API no válida.");
  const data = await response.json();
  const ids = new Set();
  if (!isObject(data) || !Array.isArray(data.items) || !data.items.every((item) => {
    if (!isObject(item) || !isIdentifier(item.id) || ids.has(item.id) ||
      !isText(item.tradeName) || !isText(item.address) ||
      !Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90 ||
      !Number.isFinite(item.longitude) || Math.abs(item.longitude) > 180) return false;
    ids.add(item.id);
    return true;
  })) throw new Error("Respuesta de la API no válida.");

  return { items: data.items.map(({ id, tradeName, address, latitude, longitude }) => ({
    id, tradeName, address, latitude, longitude,
  })) };
}
