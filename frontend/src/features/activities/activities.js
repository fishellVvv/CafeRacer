import { isIdentifier, isObject } from "../auth/auth.js";
import { parseRouteDetail } from "../routes/routes.js";

const text = value => typeof value === "string" && value.trim() !== "";
const nullableText = value => value === null || text(value);
const integer = (value, min = 0) => Number.isInteger(value) && value >= min && value <= 2147483647;
const instant = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/u.test(value) &&
  !value.startsWith("0000-") && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);

function hasPublicActivityFields(value) {
  return isObject(value) && ["event", "ride"].includes(value.type) && isIdentifier(value.id) &&
    text(value.title) && isIdentifier(value.establishmentId) && text(value.establishmentName) &&
    instant(value.startsAt) && instant(value.expectedEndAt) &&
    Date.parse(value.startsAt) < Date.parse(value.expectedEndAt) && typeof value.cancelled === "boolean" &&
    (value.type === "event" ? text(value.description) : nullableText(value.description) && text(value.meetingPoint));
}
function cleanPublicActivityFields({ type, id, title, establishmentId, establishmentName, startsAt, expectedEndAt, cancelled, description }) {
  return { type, id, title, establishmentId, establishmentName, startsAt, expectedEndAt, cancelled, description };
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
    if (!hasPublicActivityFields(item) || (item.type === "event" && item.meetingPoint !== null) ||
      (type !== "all" && item.type !== (type === "events" ? "event" : "ride"))) return false;
    const key = `${item.type}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  })) invalid();
  return { items: data.items.map(item => ({ ...cleanPublicActivityFields(item), meetingPoint: item.meetingPoint })) };
}

export async function getActivity(type, id, { signal }) {
  if (!["event", "ride"].includes(type) || typeof id !== "string") invalid();
  const path = type === "event" ? "events" : "organized-rides";
  const data = await readJson(`/api/v1/${path}/${encodeURIComponent(id)}`, signal);
  if (!hasPublicActivityFields(data) || data.type !== type || data.id !== id) invalid();
  const reservable = type === "ride" || data.accessMode !== "informational";
  if (type === "event" && !["informational", "registered_users", "active_members"].includes(data.accessMode)) invalid();
  if (type === "ride" && !nullableText(data.participationConditions)) invalid();
  if (reservable) {
    if (!integer(data.capacity, 1) || !integer(data.creditCost) ||
      !integer(data.availablePlaces, -2147483648) || !instant(data.registrationStartsAt) || !instant(data.registrationEndsAt) ||
      Date.parse(data.registrationStartsAt) >= Date.parse(data.registrationEndsAt) ||
      Date.parse(data.registrationEndsAt) > Date.parse(data.startsAt)) invalid();
  } else if ([data.capacity, data.creditCost, data.availablePlaces, data.registrationStartsAt, data.registrationEndsAt]
    .some(value => value !== null)) invalid();
  const result = { ...cleanPublicActivityFields(data), capacity: data.capacity, creditCost: data.creditCost,
    registrationStartsAt: data.registrationStartsAt, registrationEndsAt: data.registrationEndsAt, availablePlaces: data.availablePlaces };
  return type === "event" ? { ...result, accessMode: data.accessMode }
    : { ...result, participationConditions: data.participationConditions, meetingPoint: data.meetingPoint,
      route: parseRouteDetail(data.route) };
}

const format = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric",
  month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset" });
export const formatActivityTime = value => format.format(new Date(value));

const rideTime = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric",
  month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export function formatDetailActivityTime(value) {
  const parts = Object.fromEntries(rideTime.formatToParts(new Date(value)).map(part => [part.type, part.value]));
  return `${parts.day}/${parts.month}/${parts.year} a las ${parts.hour}:${parts.minute}`;
}

const shortDate = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "short" });
export function activityDate(value) {
  const parts = shortDate.formatToParts(new Date(value));
  return {
    day: parts.find(part => part.type === "day").value,
    month: parts.find(part => part.type === "month").value.replace(/\.$/u, "").toLocaleUpperCase("es-ES"),
  };
}
