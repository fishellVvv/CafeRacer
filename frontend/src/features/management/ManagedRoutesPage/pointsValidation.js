import { isIdentifier } from "../../auth/auth.js";

// The backend remains authoritative for route associations not present in the detail response.
export function validatePointDraft(points, published) {
  const errors = [];
  const positions = new Set(), ids = new Set();
  const sorted = [...points].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const point of points) {
    if (point.id !== undefined && (!isIdentifier(point.id) || ids.has(point.id))) errors.push("Los identificadores de puntos deben ser válidos y únicos.");
    if (point.id !== undefined) ids.add(point.id);
    if (!Number.isInteger(point.sortOrder) || point.sortOrder < -2147483648 || point.sortOrder > 2147483647 || positions.has(point.sortOrder)) errors.push("Las posiciones deben ser enteros únicos.");
    positions.add(point.sortOrder);
    if (!["departure", "intermediate", "arrival"].includes(point.role)) errors.push("Selecciona una función válida para cada punto.");
    if (point.name !== null && (typeof point.name !== "string" || !point.name.trim() || point.name.includes("\0"))) errors.push("El nombre de un punto no puede estar en blanco.");
    for (const [value, limit] of [[point.latitude, 90], [point.longitude, 180]]) {
      if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > limit || !/^-?\d+(?:\.\d{1,6})?$/u.test(String(value))) errors.push("Revisa las coordenadas y su precisión.");
    }
    if (point.establishmentId !== null && !isIdentifier(point.establishmentId)) errors.push("El identificador del establecimiento no es válido.");
  }
  const departures = points.filter(point => point.role === "departure").length, arrivals = points.filter(point => point.role === "arrival").length;
  if (departures > 1 || arrivals > 1) errors.push("Solo puede existir una salida y una llegada.");
  if (published && (departures !== 1 || arrivals !== 1 || sorted[0]?.role !== "departure" || sorted.at(-1)?.role !== "arrival")) errors.push("La ruta publicada necesita una salida inicial y una llegada final.");
  return [...new Set(errors)];
}
