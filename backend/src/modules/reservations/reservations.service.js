import { z } from "zod";
import { pool } from "../../db/pool.js";
import { idSchema } from "../../http/validation.js";
import { currentSessionUser, isSessionContext } from "../auth/auth.service.js";
import { findSessionUser, lockAdministrationUsers, lockOwnSession } from "../users/users.repository.js";
import { sessionDeadline } from "../../security/session-lifetime.js";
import { consumeReservationCredits, refundReservationCredits } from "../credits/credits.service.js";
import { lockPersonalCreditAccount } from "../credits/credits.repository.js";
import { findParkingBlockEstablishment, lockParkingEstablishments, lockParkingBlock } from "../parking/parking.repository.js";
import { hasConfirmedParkingReservation, insertParkingReservation, parkingReservationIsOpen,
  listOwnReservations as listOwnReservationRows, findOwnReservation, findEventEstablishment, lockReservationEvent, hasConfirmedEventReservation, eventReservationConditions, insertEventReservation,
  findCancellationRoots, lockCancellationReservation, cancelOwnReservation, cancelManagedReservation,
  listManagedReservations as listManagedReservationRows, findManagedReservation, managedResourceExists, managedEstablishmentExists,
  findRideReservationRoots, lockReservationRide, hasConfirmedRideReservation, rideReservationConditions, insertRideReservation } from "./reservations.repository.js";
import { toParkingReservationDetail, toEventReservationDetail, toRideReservationDetail } from "./reservations.mapper.js";
import { lockManagedRoute, listRoutePoints } from "../routes/routes.repository.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { HttpError } from "../../http/http-error.js";
import { recordReservationCancellation } from "../audit/audit.service.js";
import { hasCompleteRideRoute } from "../activities/activities.service.js";

const resourceSchema = z.strictObject({ resourceType: z.enum(["parking", "event", "ride"]), resourceId: idSchema });
export class ReservationError extends Error {
  constructor(reason) { super(reason); this.reason = reason; }
}

async function activeReservationUser(context) {
  const user = await currentSessionUser(context);
  if (!user) {
    if (isSessionContext(context) && (await findSessionUser(context.id))?.usr_active === false) throw new ReservationError("forbidden");
    throw new ReservationError("authentication");
  }
  return user;
}

const toOwnReservationDetail = row => row.rsv_ord_id !== null ? toRideReservationDetail(row) : row.rsv_evt_id !== null ? toEventReservationDetail(row) : toParkingReservationDetail(row);

export async function listOwnReservations(context, pagination) {
  const user = await activeReservationUser(context);
  const rows = await listOwnReservationRows(user.id, pagination);
  return { items: rows.slice(0, pagination.pageSize).map(toOwnReservationDetail),
    pagination: { ...pagination, hasNextPage: rows.length > pagination.pageSize } };
}

export async function getOwnReservation(context, reservationId) {
  const user = await activeReservationUser(context);
  const row = await findOwnReservation(user.id, reservationId);
  if (!row) throw new ReservationError("notFound");
  return toOwnReservationDetail(row);
}

function toManagedReservation(row, detail = false) {
  return { ...toOwnReservationDetail(row), participant: { id: row.participant_id, name: row.participant_name,
    lastName: row.participant_last_name, ...(detail ? { email: null, phone: null } : {}) },
  canCancelAdministratively: row.can_cancel_administratively };
}

export async function getManagedReservations(context, establishmentId, pagination, reservationId) {
  const user = await activeReservationUser(context);
  authorizeEstablishmentManagement(user, establishmentId);
  if (!await managedEstablishmentExists(establishmentId)) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
  if (reservationId !== null) {
    const row = await findManagedReservation(establishmentId, reservationId);
    if (!row) throw new ReservationError("notFound");
    return toManagedReservation(row, true);
  }
  if (pagination.resourceType && !await managedResourceExists(establishmentId, pagination.resourceType, pagination.resourceId))
    throw new HttpError(404, "No se ha encontrado el recurso solicitado.");
  const rows = await listManagedReservationRows(establishmentId, pagination);
  return { items: rows.slice(0, pagination.pageSize).map(row => toManagedReservation(row)),
    pagination: { page: pagination.page, pageSize: pagination.pageSize, hasNextPage: rows.length > pagination.pageSize } };
}

// Resource roots and the owner are locked in the same order as confirmation and
// complete cancellation. This core can later serve an authorized administrative action.
export async function cancelReservation(context, sid, reservationId) {
  if (!isSessionContext(context) || typeof sid !== "string" || !sid) throw new ReservationError("authentication");
  for (let attempt = 0; ; attempt++) {
    try { return await runOwnCancellation(context, sid, reservationId); }
    catch (error) {
      if (attempt < 2 && (error instanceof ReservationError && error.reason === "resourceChanged" || ["40001", "40P01"].includes(error.code))) continue;
      throw error;
    }
  }
}

async function runOwnCancellation(context, sid, reservationId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const roots = await findCancellationRoots(client, context.id, reservationId);
    if (roots?.establishment_id) await lockParkingEstablishments(client, [roots.establishment_id]);
    const [holder] = await lockAdministrationUsers(client, context.id, context.id);
    if (!holder) throw new ReservationError("authentication");
    if (!holder.usr_active) throw new ReservationError("forbidden");
    if (holder.usr_administrative_role !== context.administrativeRole || holder.usr_est_managed_id !== context.managedEstablishmentId)
      throw new ReservationError("authentication");
    const session = await lockOwnSession(client, sid, context.id);
    const validSession = () => session?.authenticatedAt !== undefined && isSessionContext(session.user) && session.user.id === context.id &&
      session.user.administrativeRole === context.administrativeRole && session.user.managedEstablishmentId === context.managedEstablishmentId && Date.now() < sessionDeadline(session);
    if (!validSession()) throw new ReservationError("authentication");
    if (!roots?.establishment_id) throw new ReservationError("notFound");
    if (roots.rsv_ord_id) await lockManagedRoute(client, roots.ord_rte_id);
    const resource = roots.rsv_pbl_id ? await lockParkingBlock(client, roots.establishment_id, roots.rsv_pbl_id) :
      roots.rsv_evt_id ? await lockReservationEvent(client, roots.rsv_evt_id) : await lockReservationRide(client, roots.rsv_ord_id);
    const current = await findCancellationRoots(client, context.id, reservationId);
    if (!current) throw new ReservationError("notFound");
    if (!resource || ["establishment_id", "ord_rte_id", "rsv_pbl_id", "rsv_evt_id", "rsv_ord_id"].some(key => current[key] !== roots[key]))
      throw new ReservationError("resourceChanged");
    const reservation = await lockCancellationReservation(client, context.id, reservationId);
    if (!reservation) throw new ReservationError("notFound");
    if (reservation.rsv_status !== "confirmed") throw new ReservationError("unavailable");
    if (!await lockPersonalCreditAccount(client, context.id)) throw new Error("Missing reservation credit account");
    if (!validSession()) throw new ReservationError("authentication");
    if (!await cancelOwnReservation(client, context.id, reservationId)) throw new ReservationError("unavailable");
    await refundReservationCredits(client, reservationId);
    if (!await lockOwnSession(client, sid, context.id) || !validSession()) throw new ReservationError("authentication");
    const row = await findOwnReservation(context.id, reservationId, client);
    await client.query("COMMIT");
    return toOwnReservationDetail(row);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function cancelAdministrativeReservation(context, sid, establishmentId, reservationId, reason) {
  if (!isSessionContext(context) || typeof sid !== "string" || !sid) throw new ReservationError("authentication");
  authorizeEstablishmentManagement(context, establishmentId);
  for (let attempt = 0; ; attempt++) {
    try { return await runAdministrativeCancellation(context, sid, establishmentId, reservationId, reason); }
    catch (error) {
      if (attempt < 2 && (error instanceof ReservationError && error.reason === "resourceChanged" || ["40001", "40P01"].includes(error.code))) continue;
      throw error;
    }
  }
}

async function runAdministrativeCancellation(context, sid, establishmentId, reservationId, reason) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    await lockParkingEstablishments(client, [establishmentId]);
    const roots = await findCancellationRoots(client, null, reservationId);
    const users = await lockAdministrationUsers(client, context.id, roots?.rsv_usr_id ?? context.id);
    const actor = users.find(user => user.usr_id === context.id);
    if (!actor) throw new ReservationError("authentication");
    if (!actor.usr_active) throw new ReservationError("forbidden");
    if (actor.usr_administrative_role !== context.administrativeRole || actor.usr_est_managed_id !== context.managedEstablishmentId)
      throw new ReservationError("authentication");
    const session = await lockOwnSession(client, sid, context.id);
    const validSession = () => session?.authenticatedAt !== undefined && isSessionContext(session.user) && session.user.id === context.id &&
      session.user.administrativeRole === context.administrativeRole && session.user.managedEstablishmentId === context.managedEstablishmentId && Date.now() < sessionDeadline(session);
    if (!validSession()) throw new ReservationError("authentication");
    authorizeEstablishmentManagement(context, establishmentId);
    if (!roots || roots.establishment_id !== establishmentId) throw new ReservationError("notFound");
    if (roots.rsv_ord_id) await lockManagedRoute(client, roots.ord_rte_id);
    const resource = roots.rsv_pbl_id ? await lockParkingBlock(client, establishmentId, roots.rsv_pbl_id) :
      roots.rsv_evt_id ? await lockReservationEvent(client, roots.rsv_evt_id) : await lockReservationRide(client, roots.rsv_ord_id);
    const current = await findCancellationRoots(client, null, reservationId);
    if (!current) throw new ReservationError("notFound");
    if (!resource || ["rsv_usr_id", "establishment_id", "ord_rte_id", "rsv_pbl_id", "rsv_evt_id", "rsv_ord_id"].some(key => current[key] !== roots[key]))
      throw new ReservationError("resourceChanged");
    const reservation = await lockCancellationReservation(client, roots.rsv_usr_id, reservationId);
    if (!reservation) throw new ReservationError("notFound");
    if (reservation.rsv_status !== "confirmed") throw new ReservationError("unavailable");
    if (!await lockPersonalCreditAccount(client, roots.rsv_usr_id)) throw new Error("Missing reservation credit account");
    if (!validSession()) throw new ReservationError("authentication");
    if (!await cancelManagedReservation(client, context.id, reservationId, reason)) throw new ReservationError("unavailable");
    await refundReservationCredits(client, reservationId);
    await recordReservationCancellation(client, context.id, reservationId, reason);
    if (!await lockOwnSession(client, sid, context.id) || !validSession()) throw new ReservationError("authentication");
    const row = await findManagedReservation(establishmentId, reservationId, client);
    await client.query("COMMIT");
    return toManagedReservation(row, true);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

// Personal confirmation: ownership always comes from the current session. The
// returned row includes the locked resource instants and cancellation eligibility;
// it remains internal, not the HTTP ReservationDetail representation.
export async function confirmReservation(context, sid, resource) {
  if (!isSessionContext(context) || typeof sid !== "string" || !sid) throw new ReservationError("authentication");
  const input = resourceSchema.safeParse(resource);
  if (!input.success) throw new ReservationError("invalidInput");
  for (let attempt = 0; ; attempt++) {
    try { return await runConfirmation(context, sid, input.data); }
    catch (error) {
      // At most three complete attempts, each after an acknowledged ROLLBACK.
      // Business errors and ambiguous COMMIT/network results are never retried.
      if (attempt < 2 && (error instanceof ReservationError && error.reason === "resourceChanged" ||
          ["40001", "40P01"].includes(error.code))) continue;
      throw error;
    }
  }
}

async function runConfirmation(context, sid, { resourceId, resourceType }) {
  const isEvent = resourceType === "event", isRide = resourceType === "ride", isActivity = isEvent || isRide;
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const roots = isRide ? await findRideReservationRoots(client, resourceId) : null;
    const establishmentId = isRide ? roots?.ord_est_id : await (isEvent ? findEventEstablishment : findParkingBlockEstablishment)(client, resourceId);
    const establishments = establishmentId ? await lockParkingEstablishments(client, [establishmentId]) : [];
    // Reuse the sorted user-root lock, for the holder only. Administrative role
    // grants no extra reservation rights and no third-party owner is accepted.
    const [holder] = await lockAdministrationUsers(client, context.id, context.id);
    if (!holder) throw new ReservationError("authentication");
    if (!holder.usr_active) throw new ReservationError("forbidden");
    if (holder.usr_administrative_role !== context.administrativeRole || holder.usr_est_managed_id !== context.managedEstablishmentId) {
      throw new ReservationError("authentication");
    }
    const session = await lockOwnSession(client, sid, context.id);
    const validSession = () => session?.authenticatedAt !== undefined && isSessionContext(session.user) &&
      session.user.id === context.id && session.user.administrativeRole === context.administrativeRole &&
      session.user.managedEstablishmentId === context.managedEstablishmentId && Date.now() < sessionDeadline(session);
    if (!validSession()) throw new ReservationError("authentication");
    if (!establishmentId) throw new ReservationError("notFound");
    // Discover roots before locking, then acquire route before ride, as in activity management.
    const route = isRide ? await lockManagedRoute(client, roots.ord_rte_id) : null;
    const block = isRide ? await lockReservationRide(client, resourceId) :
      await (isEvent ? lockReservationEvent(client, resourceId) : lockParkingBlock(client, establishmentId, resourceId));
    const currentEstablishmentId = isRide ? block?.ord_est_id : isEvent ? block?.evt_est_id : block?.pbl_est_id;
    if (!block || currentEstablishmentId !== establishmentId || (isRide && block.ord_rte_id !== roots.ord_rte_id)) {
      const current = isRide ? await findRideReservationRoots(client, resourceId) : null;
      const currentId = isRide ? current?.ord_est_id : await (isEvent ? findEventEstablishment : findParkingBlockEstablishment)(client, resourceId);
      throw new ReservationError(currentId && (currentId !== establishmentId || (isRide && current?.ord_rte_id !== roots.ord_rte_id)) ? "resourceChanged" : "notFound");
    }
    if (isActivity && (isRide ? block.ord_publication_status : block.evt_publication_status) !== "published") throw new ReservationError("notFound");
    if (!establishments[0]?.est_active || (isRide ? block.ord_cancelled : isEvent ? block.evt_cancelled || block.evt_access_mode === "informational" : block.pbl_cancelled || !block.before_start)) throw new ReservationError("unavailable");
    if (isRide && (!route || !hasCompleteRideRoute(await listRoutePoints(roots.ord_rte_id, client)))) throw new ReservationError("unavailable");
    if (await (isRide ? hasConfirmedRideReservation : isEvent ? hasConfirmedEventReservation : hasConfirmedParkingReservation)(client, context.id, resourceId)) throw new ReservationError("duplicate");
    if (block.confirmed >= (isRide ? block.ord_capacity : isEvent ? block.evt_capacity : block.pbl_capacity)) throw new ReservationError("full");
    if (!await lockPersonalCreditAccount(client, context.id)) throw new ReservationError("accountNotFound");
    if (!validSession()) throw new ReservationError("authentication");
    if (isActivity) {
      const conditions = await (isRide ? rideReservationConditions : eventReservationConditions)(client, resourceId, context.id);
      if (!conditions.open) throw new ReservationError("unavailable");
      if (!conditions.member) throw new ReservationError("membership");
    }
    const reservation = await (isRide ? insertRideReservation : isEvent ? insertEventReservation : insertParkingReservation)(client, context.id, resourceId);
    if (!reservation) throw new ReservationError("unavailable");
    await consumeReservationCredits(client, reservation.rsv_id);
    const conditions = isActivity ? await (isRide ? rideReservationConditions : eventReservationConditions)(client, resourceId, context.id) : null;
    const canCancel = isActivity ? conditions.can_cancel : await parkingReservationIsOpen(client, resourceId);
    if (isActivity ? !conditions.open : !canCancel) throw new ReservationError("unavailable");
    if (isActivity && !conditions.member) throw new ReservationError("membership");
    if (!await lockOwnSession(client, sid, context.id) || !validSession()) throw new ReservationError("authentication");
    await client.query("COMMIT");
    return { ...reservation, starts_at: block.starts_at, ends_at: block.ends_at, can_cancel: canCancel, ...(isActivity ? { resource_title: isRide ? block.ord_title : block.evt_title } : {}) };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505" && ["rsv_confirmed_parking_uq", "rsv_confirmed_event_uq", "rsv_confirmed_ride_uq"].includes(error.constraint)) throw new ReservationError("duplicate");
    throw error;
  } finally { client.release(); }
}
