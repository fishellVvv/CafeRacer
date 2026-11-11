export const initial = { name: "", difficulty: "", routeType: "", shortDescription: "", fullDescription: "", geographicArea: "", approximateDistanceKm: "", estimatedDurationMinutes: "", offroadPercentage: "" };
export const labels = { name: "Nombre", shortDescription: "Descripción breve", fullDescription: "Descripción completa", geographicArea: "Zona geográfica", approximateDistanceKm: "Distancia aproximada (km)", estimatedDurationMinutes: "Duración estimada (min)", offroadPercentage: "Porcentaje offroad" };

export function parseForm(values) {
  const numeric = ["approximateDistanceKm", "estimatedDurationMinutes", "offroadPercentage"];
  const data = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, numeric.includes(key) ? (value === "" ? null : Number(value)) : (value.trim() || (key === "name" || key === "difficulty" || key === "routeType" ? "" : null))]));
  if (!data.name || !data.difficulty || !data.routeType || numeric.some(key => data[key] !== null && !Number.isFinite(data[key])) ||
      (data.approximateDistanceKm !== null && (data.approximateDistanceKm < 0 || data.approximateDistanceKm > 99999999.99 || !/^\d+(?:\.\d{1,2})?$/u.test(values.approximateDistanceKm))) ||
      (data.estimatedDurationMinutes !== null && (!Number.isInteger(data.estimatedDurationMinutes) || data.estimatedDurationMinutes < 1 || data.estimatedDurationMinutes > 2147483647)) ||
      (data.offroadPercentage !== null && (data.offroadPercentage < 0 || data.offroadPercentage > 100))) return null;
  return data;
}

