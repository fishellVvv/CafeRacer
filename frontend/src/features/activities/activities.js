import { isIdentifier, isObject } from "../auth/auth.js";
import { parseRouteDetail } from "../routes/routes.js";

const text = value => typeof value === "string" && value.trim() !== "";
const nullableText = value => value === null || text(value);
const integer = (value, min = 0) => Number.isInteger(value) && value >= min && value <= 2147483647;
const instant = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/u.test(value) &&
  !value.startsWith("0000-") && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);

function summary(value) {
  return isObject(value) && ["event", "ride"].includes(value.type) && isIdentifier(value.id) &&
    text(value.title) && isIdentifier(value.establishmentId) && text(value.establishmentName) &&
    instant(value.startsAt) && instant(value.expectedEndAt) &&
    Date.parse(value.startsAt) < Date.parse(value.expectedEndAt) && typeof value.cancelled === "boolean";
}
function cleanSummary({ type, id, title, establishmentId, establishmentName, startsAt, expectedEndAt, cancelled }) {
  return { type, id, title, establishmentId, establishmentName, startsAt, expectedEndAt, cancelled };
}
async function readJson(url, signal) {
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal });
  if (!response.ok) {
    const error = new Error("No se ha podido cargar la actividad.");
    error.status = response.status;
    throw error;
  }
  if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new Error("Respuesta de la API no válida.");
  }
  return response.json();
}
const invalid = () => { throw new Error("Respuesta de la API no válida."); };

export async function getActivities(type, { signal }) {
  if (!["all", "events", "rides"].includes(type)) invalid();
  const data = await readJson(`/api/v1/activities?type=${type}`, signal), seen = new Set();
  if (!isObject(data) || !Array.isArray(data.items) || !data.items.every(item => {
    if (!summary(item) || (type !== "all" && item.type !== (type === "events" ? "event" : "ride"))) return false;
    const key = `${item.type}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  })) invalid();
  return { items: data.items.map(cleanSummary) };
}

export async function getActivity(type, id, { signal }) {
  if (!["event", "ride"].includes(type) || typeof id !== "string") invalid();
  const path = type === "event" ? "events" : "organized-rides";
  const data = await readJson(`/api/v1/${path}/${encodeURIComponent(id)}`, signal);
  if (!summary(data) || data.type !== type || data.id !== id) invalid();
  const reservable = type === "ride" || data.accessMode !== "informational";
  if (type === "event" && (!text(data.description) ||
    !["informational", "registered_users", "active_members"].includes(data.accessMode))) invalid();
  if (type === "ride" && (!nullableText(data.description) || !nullableText(data.participationConditions) || !text(data.meetingPoint))) invalid();
  if (reservable) {
    if (!integer(data.capacity, 1) || !integer(data.creditCost) ||
      !integer(data.availablePlaces, -2147483648) || !instant(data.registrationStartsAt) || !instant(data.registrationEndsAt) ||
      Date.parse(data.registrationStartsAt) >= Date.parse(data.registrationEndsAt) ||
      Date.parse(data.registrationEndsAt) > Date.parse(data.startsAt)) invalid();
  } else if ([data.capacity, data.creditCost, data.availablePlaces, data.registrationStartsAt, data.registrationEndsAt]
    .some(value => value !== null)) invalid();
  const result = { ...cleanSummary(data), description: data.description, capacity: data.capacity, creditCost: data.creditCost,
    registrationStartsAt: data.registrationStartsAt, registrationEndsAt: data.registrationEndsAt, availablePlaces: data.availablePlaces };
  return type === "event" ? { ...result, accessMode: data.accessMode }
    : { ...result, participationConditions: data.participationConditions, meetingPoint: data.meetingPoint,
      route: parseRouteDetail(data.route) };
}

const format = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric",
  month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset" });
export const formatActivityTime = value => format.format(new Date(value));
