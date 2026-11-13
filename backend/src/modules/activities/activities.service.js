import { lockAdministrationUserSet } from "../users/users.repository.js";
import { refundReservationCredits } from "../credits/credits.service.js";
import { lockManagedRoute, listRoutePoints } from "../routes/routes.repository.js";
import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { recordRideCancellation, recordEventCancellation, recordActivityPublication, recordRideUpdate, recordRideCreation, recordEventChange } from "../audit/audit.service.js";
import { validateRideInput, validateEventInput, validateRideState, validateEventState } from "./activities.validation.js";
import { toManagedRideDetail, toManagedEventDetail } from "./activities.mapper.js";
import { listConfirmedRideReservations, cancelRideIfOpen, cancelRideReservations, rideBeforeEnd, listConfirmedEventReservations, lockReservationAccounts, cancelEventIfOpen, cancelEventReservations, eventBeforeEnd, setActivityPublication, hasFutureConfirmedActivity, findRideRoots, lockRide, countConfirmedRides, updateRide, findManagedRide, insertRide, countConfirmedEvents, findManagedEvent, insertEvent, lockEvent, updateEvent } from "./activities.repository.js";

const bookingFields = ["capacity", "creditCost", "registrationStartsAt", "registrationEndsAt"];
const protectedFields = ["establishmentId", "startsAt", "expectedEndAt", "accessMode", "creditCost"];
const dates = new Set(["startsAt", "expectedEndAt", "registrationStartsAt", "registrationEndsAt"]);
const differs = (key, a, b) => dates.has(key) && a !== null && b !== null ? Date.parse(a) !== Date.parse(b) : a !== b;

export async function saveManagedEvent(context, sid, establishmentId, eventId, input) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const targetId = input.establishmentId ?? establishmentId;
    // Establishments are locked in numeric order before the event, as required by AT-21.
    const ids = [...new Set([establishmentId, targetId])].sort((a, b) => BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0);
    const establishments = new Map();
    for (const id of ids) establishments.set(id, await lockEstablishment(client, id));
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    authorizeEstablishmentManagement(context, establishmentId);
    if (Object.hasOwn(input, "establishmentId") && context.administrativeRole !== "general_administrator")
      throw new HttpError(403, "No dispone de permisos para reasignar el evento.");
    if (!establishments.get(establishmentId)) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    if (!establishments.get(targetId)) throw new HttpError(422, "El establecimiento de destino no existe.");
    let previous = null, previousDates;
    if (eventId !== null) {
      // Future event confirmations must acquire this same row lock before checking availability.
      const locked = await lockEvent(client, eventId);
      if (!locked || locked.evt_est_id !== establishmentId) throw new HttpError(404, "No se ha encontrado el evento solicitado.");
      const row = await findManagedEvent(establishmentId, eventId, client);
      previous = toManagedEventDetail(row);
      previousDates = row.audit_dates;
    }
    const next = { capacity: null, creditCost: null, registrationStartsAt: null, registrationEndsAt: null,
      ...previous, ...input, establishmentId: targetId };
    if (previous && previous.accessMode !== "informational" && next.accessMode === "informational" &&
      (!Object.hasOwn(input, "accessMode") || bookingFields.some(key => !Object.hasOwn(input, key) || input[key] !== null)))
      throw new HttpError(422, "La conversión requiere indicar explícitamente los cuatro campos de inscripción a null.");
    validateEventState(next);
    const confirmed = previous ? await countConfirmedEvents(client, eventId) : 0;
    if (confirmed && (protectedFields.some(key => differs(key, previous[key], next[key])) || next.capacity < confirmed))
      throw new HttpError(409, "El evento está protegido por reservas confirmadas.");
    let id = eventId;
    if (id === null) id = await insertEvent(client, next);
    else await updateEvent(client, id, next);
    const fields = ["title", "description", "startsAt", "expectedEndAt", "accessMode", ...bookingFields, "establishmentId"];
    const saved = await findManagedEvent(targetId, id, client), result = toManagedEventDetail(saved);
    // PostgreSQL JSON preserves timestamp precision; JS Date would hide microsecond changes.
    const before = { ...previous, ...previousDates }, after = { ...result, ...saved.audit_dates };
    const changed = fields.filter(key => !previous || before[key] !== after[key]);
    if (!previous || changed.length) await recordEventChange(client, context.id, id,
      previous ? Object.fromEntries(changed.map(key => [key, before[key]])) : null,
      Object.fromEntries(changed.map(key => [key, after[key]])));
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function createManagedRide(context, sid, establishmentId, data) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const establishment = await lockEstablishment(client, establishmentId);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    authorizeEstablishmentManagement(context, establishmentId);
    if (!establishment) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    // The same route row serializes publication, point replacement and new associations.
    const route = await lockManagedRoute(client, data.routeId);
    const points = await validateRideRoute(client, route, data.routeId, establishmentId, context);
    const id = await insertRide(client, establishmentId, data);
    await recordRideCreation(client, context.id, id);
    const result = toManagedRideDetail(await findManagedRide(establishmentId, id, client), points);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export function hasCompleteRideRoute(points) {
  return points.length >= 2 && points[0].rpt_point_role === "departure" && points.at(-1).rpt_point_role === "arrival" &&
    points.filter(point => point.rpt_point_role === "departure").length === 1 &&
    points.filter(point => point.rpt_point_role === "arrival").length === 1;
}

async function validateRideRoute(client, route, id, establishmentId, context) {
  if (!route) throw new HttpError(422, "La ruta seleccionada no existe.");
  if (route.rte_publication_status !== "published" &&
      !(route.rte_est_responsible_id === establishmentId ||
        (route.rte_est_responsible_id === null && context.administrativeRole === "general_administrator")))
    throw new HttpError(403, "No dispone de permisos para utilizar la ruta seleccionada.");
  const points = await listRoutePoints(id, client);
  if (!hasCompleteRideRoute(points))
    throw new HttpError(409, "La ruta debe tener un recorrido completo y ordenado.");
  return points;
}

const rideFields = ["title", "description", "participationConditions", "meetingPoint", "startsAt", "expectedEndAt",
  "capacity", "creditCost", "registrationStartsAt", "registrationEndsAt", "establishmentId", "routeId"];
const protectedRideFields = ["startsAt", "expectedEndAt", "meetingPoint", "establishmentId", "routeId", "creditCost"];
const compareIds = (a, b) => BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0;
class RideRootsChanged extends Error {}

export async function editManagedRide(context, sid, establishmentId, rideId, input) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const targetId = input.establishmentId ?? establishmentId;
      const establishments = new Map();
      for (const id of [...new Set([establishmentId, targetId])].sort(compareIds))
        establishments.set(id, await lockEstablishment(client, id));
      const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
      authorizeEstablishmentManagement(context, establishmentId);
      if (Object.hasOwn(input, "establishmentId") && context.administrativeRole !== "general_administrator")
        throw new HttpError(403, "No dispone de permisos para reasignar la salida.");
      if (!establishments.get(establishmentId)) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
      if (!establishments.get(targetId)) throw new HttpError(422, "El establecimiento de destino no existe.");
      // This preliminary read identifies route roots only; all decisions are revalidated after locks.
      const roots = await findRideRoots(client, establishmentId, rideId);
      if (!roots) throw new HttpError(404, "No se ha encontrado la salida solicitada.");
      const targetRouteId = input.routeId ?? roots.ord_rte_id;
      const routes = new Map();
      for (const id of [...new Set([roots.ord_rte_id, targetRouteId])].sort(compareIds))
        routes.set(id, await lockManagedRoute(client, id));
      const locked = await lockRide(client, rideId);
      if (!locked || locked.ord_est_id !== establishmentId) throw new HttpError(404, "No se ha encontrado la salida solicitada.");
      if (locked.ord_rte_id !== roots.ord_rte_id) throw new RideRootsChanged();
      const row = await findManagedRide(establishmentId, rideId, client);
      const previous = { ...toManagedRideDetail(row, []), routeId: roots.ord_rte_id };
      const next = { ...previous, ...input, establishmentId: targetId, routeId: targetRouteId };
      validateRideState(next);
      const confirmed = await countConfirmedRides(client, rideId);
      if (confirmed && (protectedRideFields.some(key => differs(key, previous[key], next[key])) || next.capacity < confirmed))
        throw new HttpError(409, "La salida está protegida por reservas confirmadas.");
      const associationChanged = targetRouteId !== roots.ord_rte_id || targetId !== establishmentId;
      const points = associationChanged ? await validateRideRoute(client, routes.get(targetRouteId), targetRouteId, targetId, context)
        : await listRoutePoints(targetRouteId, client);
      await updateRide(client, rideId, next);
      const saved = await findManagedRide(targetId, rideId, client), result = toManagedRideDetail(saved, points);
      const before = { ...previous, ...row.audit_dates }, after = { ...result, routeId: targetRouteId, ...saved.audit_dates };
      const changed = rideFields.filter(key => before[key] !== after[key]);
      if (changed.length) await recordRideUpdate(client, context.id, rideId, Object.fromEntries(changed.map(key => [key, before[key]])),
        Object.fromEntries(changed.map(key => [key, after[key]])));
      if (!validSession()) throw new ProfileAuthenticationError();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if (!(error instanceof RideRootsChanged)) throw error;
      if (attempt === 2) throw new HttpError(409, "La salida ha cambiado; vuelva a consultar sus datos.");
    } finally { client.release(); }
  }
}

function validateActivityForPublication(type, detail) {
  try {
    if (type === "event") {
      const fields = ["title", "description", "startsAt", "expectedEndAt", "accessMode", "capacity", "creditCost", "registrationStartsAt", "registrationEndsAt"];
      const data = validateEventInput(Object.fromEntries(fields.map(field => [field, detail[field]])));
      validateEventState(data);
    } else {
      const fields = ["title", "description", "participationConditions", "meetingPoint", "startsAt", "expectedEndAt", "capacity", "creditCost", "registrationStartsAt", "registrationEndsAt"];
      validateRideInput({ ...Object.fromEntries(fields.map(field => [field, detail[field]])), routeId: detail.route.id });
    }
  } catch (error) {
    if (error instanceof HttpError && error.status === 422) throw new HttpError(409, "La actividad no reúne las condiciones para publicarse.");
    throw error;
  }
}

export async function changeActivityPublication(context, sid, establishmentId, id, type, action) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const establishment = await lockEstablishment(client, establishmentId);
      const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
      authorizeEstablishmentManagement(context, establishmentId);
      if (!establishment) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
      let roots, points;
      if (type === "ride") {
        roots = await findRideRoots(client, establishmentId, id);
        if (!roots) throw new HttpError(404, "No se ha encontrado la actividad solicitada.");
        await lockManagedRoute(client, roots.ord_rte_id);
      }
      const locked = type === "event" ? await lockEvent(client, id) : await lockRide(client, id);
      if (!locked || (type === "event" ? locked.evt_est_id : locked.ord_est_id) !== establishmentId)
        throw new HttpError(404, "No se ha encontrado la actividad solicitada.");
      if (type === "ride" && locked.ord_rte_id !== roots.ord_rte_id) throw new RideRootsChanged();
      const row = type === "event" ? await findManagedEvent(establishmentId, id, client) : await findManagedRide(establishmentId, id, client);
      const previousStatus = row.publication_status, publish = action === "publish";
      if (publish ? previousStatus === "published" : previousStatus !== "published")
        throw new HttpError(409, "La actividad no permite esta transición.");
      if (type === "ride") points = await listRoutePoints(roots.ord_rte_id, client);
      const detail = type === "event" ? toManagedEventDetail(row) : toManagedRideDetail(row, points);
      if (publish) {
        if (detail.cancelled) throw new HttpError(409, "Una actividad cancelada no puede publicarse.");
        validateActivityForPublication(type, detail);
        // A previously associated withdrawn route remains eligible; only its path is checked.
        if (type === "ride" && !hasCompleteRideRoute(points))
          throw new HttpError(409, "La ruta debe tener un recorrido completo y ordenado.");
      } else if (await hasFutureConfirmedActivity(client, type, id)) {
        throw new HttpError(409, "La actividad tiene reservas confirmadas de una actividad no finalizada.");
      }
      const newStatus = publish ? "published" : "withdrawn";
      await setActivityPublication(client, type, id, newStatus);
      await recordActivityPublication(client, context.id, id, type, action, previousStatus, newStatus);
      const saved = type === "event" ? await findManagedEvent(establishmentId, id, client) : await findManagedRide(establishmentId, id, client);
      const result = type === "event" ? toManagedEventDetail(saved) : toManagedRideDetail(saved, points);
      if (!validSession()) throw new ProfileAuthenticationError();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if (!(error instanceof RideRootsChanged)) throw error;
      if (attempt === 2) throw new HttpError(409, "La salida ha cambiado; vuelva a consultar sus datos.");
    } finally { client.release(); }
  }
}

class ActivityCancellationRootsChanged extends Error {}

export async function cancelManagedActivity(context, sid, establishmentId, activityId, type) {
  const ride = type === "ride";
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const establishment = await lockEstablishment(client, establishmentId);
      const reservations = ride ? listConfirmedRideReservations : listConfirmedEventReservations;
      // Discovery identifies user roots only; decisions use fresh rows after the resource lock.
      const discovered = await reservations(client, activityId);
      const userIds = [...new Set([context.id, ...discovered.map(row => row.rsv_usr_id)])].sort(compareIds);
      await lockAdministrationUserSet(client, userIds);
      const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
      authorizeEstablishmentManagement(context, establishmentId);
      if (!establishment) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
      let roots;
      if (ride) {
        roots = await findRideRoots(client, establishmentId, activityId);
        if (!roots) throw new HttpError(404, "No se ha encontrado la salida solicitada.");
        await lockManagedRoute(client, roots.ord_rte_id);
      }
      const locked = ride ? await lockRide(client, activityId) : await lockEvent(client, activityId);
      if (!locked || (ride ? locked.ord_est_id : locked.evt_est_id) !== establishmentId)
        throw new HttpError(404, "No se ha encontrado la actividad solicitada.");
      if (ride && locked.ord_rte_id !== roots.ord_rte_id) throw new ActivityCancellationRootsChanged();
      const confirmed = await reservations(client, activityId, true);
      if (confirmed.some(row => !userIds.includes(row.rsv_usr_id))) throw new ActivityCancellationRootsChanged();
      const affectedUsers = [...new Set(confirmed.map(row => row.rsv_usr_id))];
      const accounts = await lockReservationAccounts(client, affectedUsers);
      if (accounts.length !== affectedUsers.length) throw new Error("Missing reservation credit account");
      // Obtain the deadline inside PostgreSQL after every root and account wait.
      const cancelIfOpen = ride ? cancelRideIfOpen : cancelEventIfOpen;
      if (!await cancelIfOpen(client, establishmentId, activityId))
        throw new HttpError(409, "La actividad ya está cancelada o ha finalizado.");
      const cancelled = await (ride ? cancelRideReservations : cancelEventReservations)(client, activityId);
      if (cancelled.length !== confirmed.length) throw new Error("Reservation set changed during cancellation");
      for (const row of cancelled) await refundReservationCredits(client, row.rsv_id);
      await (ride ? recordRideCancellation : recordEventCancellation)(client, context.id, activityId);
      if (!await (ride ? rideBeforeEnd : eventBeforeEnd)(client, activityId))
        throw new HttpError(409, "La actividad ha finalizado.");
      if (!validSession()) throw new ProfileAuthenticationError();
      let result;
      if (ride) {
        const row = await findManagedRide(establishmentId, activityId, client);
        result = toManagedRideDetail(row, await listRoutePoints(roots.ord_rte_id, client));
      } else {
        result = toManagedEventDetail(await findManagedEvent(establishmentId, activityId, client));
      }
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if (!(error instanceof ActivityCancellationRootsChanged)) throw error;
      if (attempt === 2) throw new HttpError(409, "La actividad ha cambiado; vuelva a consultar sus datos.");
    } finally { client.release(); }
  }
}
