const zone = "Europe/Madrid";
const localFormat = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const parts = date => Object.fromEntries(localFormat.formatToParts(date).map(part => [part.type, part.value]));
export function localParkingTime(instant) {
  const p = parts(new Date(instant));
  return `${p.year.padStart(4, "0")}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}` + (instant.match(/\.\d+/u)?.[0] ?? "");
}
export const todayInMadrid = () => localParkingTime(new Date().toISOString()).slice(0, 10);
// Native datetime-local controls expose millisecond precision. Unchanged fields
// retain the original server instant in the PATCH, including its microseconds.
export const parkingInputTime = instant => localParkingTime(instant).replace(/(\.\d{3})\d+/u, "$1");
export const formatParkingTime = instant => new Intl.DateTimeFormat("es-ES", { timeZone: zone,
  year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset" }).format(new Date(instant));
const compactTime = new Intl.DateTimeFormat("es-ES", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const formatCompactTime = instant => compactTime.format(new Date(instant)).replace(",", "");
export const offsetLabel = instant => new Intl.DateTimeFormat("es-ES", { timeZone: zone, timeZoneName: "longOffset" })
  .formatToParts(new Date(instant)).find(part => part.type === "timeZoneName").value.replace("GMT", "UTC");

// Resolve wall-clock input against Madrid's actual calendar. A skipped hour has
// no candidates; a repeated hour has two and requires an explicit user choice.
export function madridInstants(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/u.test(value) || value.startsWith("0000-")) return [];
  const full = value.length === 16 ? value + ":00" : value;
  const seconds = full.split(".")[0], naive = Date.parse(seconds + "Z");
  if (!Number.isFinite(naive) || new Date(naive).toISOString().slice(0, 19) !== seconds) return [];
  const offsets = new Set([-86400000, 0, 86400000].map(delta => {
    const sample = naive + delta, p = parts(new Date(sample));
    return Date.parse(`${p.year.padStart(4, "0")}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) - sample;
  }));
  return [...offsets].map(offset => new Date(naive - offset).toISOString().slice(0, 19) + (full.match(/\.\d+/u)?.[0] ?? "") + "Z")
    .filter(instant => localParkingTime(instant) === full).sort();
}
