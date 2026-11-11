import { z } from "zod";
import { pool } from "../../db/pool.js";
import { idSchema } from "../../http/validation.js";
import { currentSessionUser, isSessionContext } from "../auth/auth.service.js";
import { findSessionUser, lockAdministrationUsers, lockOwnSession } from "../users/users.repository.js";
import { sessionDeadline } from "../../security/session-lifetime.js";
import { consumeReservationCredits } from "../credits/credits.service.js";
import { lockPersonalCreditAccount } from "../credits/credits.repository.js";
import { findParkingBlockEstablishment, lockParkingEstablishments, lockParkingBlock } from "../parking/parking.repository.js";
import { hasConfirmedParkingReservation, insertParkingReservation, parkingReservationIsOpen,
  listOwnReservations as listOwnReservationRows, findOwnReservation, findEventEstablishment, lockReservationEvent, hasConfirmedEventReservation, eventReservationConditions, insertEventReservation } from "./reservations.repository.js";
import { toParkingReservationDetail, toEventReservationDetail } from "./reservations.mapper.js";

const resourceSchema = z.strictObject({ resourceType: z.enum(["parking", "event"]), resourceId: idSchema });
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

const toOwnReservationDetail = row => (row.rsv_evt_id === null ? toParkingReservationDetail(row) : toEventReservationDetail(row));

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
  const isEvent = resourceType === "event";
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const establishmentId = await (isEvent ? findEventEstablishment : findParkingBlockEstablishment)(client, resourceId);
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
    const block = await (isEvent ? lockReservationEvent(client, resourceId) : lockParkingBlock(client, establishmentId, resourceId));
    const currentEstablishmentId = isEvent ? block?.evt_est_id : block?.pbl_est_id;
    if (!block || currentEstablishmentId !== establishmentId) {
      const currentId = await (isEvent ? findEventEstablishment : findParkingBlockEstablishment)(client, resourceId);
      throw new ReservationError(currentId && currentId !== establishmentId ? "resourceChanged" : "notFound");
    }
    if (isEvent && block.evt_publication_status !== "published") throw new ReservationError("notFound");
    if (!establishments[0]?.est_active || (isEvent ? block.evt_cancelled || block.evt_access_mode === "informational" : block.pbl_cancelled || !block.before_start)) throw new ReservationError("unavailable");
    if (await (isEvent ? hasConfirmedEventReservation : hasConfirmedParkingReservation)(client, context.id, resourceId)) throw new ReservationError("duplicate");
    if (block.confirmed >= (isEvent ? block.evt_capacity : block.pbl_capacity)) throw new ReservationError("full");
    if (!await lockPersonalCreditAccount(client, context.id)) throw new ReservationError("accountNotFound");
    if (!validSession()) throw new ReservationError("authentication");
    if (isEvent) {
      const conditions = await eventReservationConditions(client, resourceId, context.id);
      if (!conditions.open) throw new ReservationError("unavailable");
      if (!conditions.member) throw new ReservationError("membership");
    }
    const reservation = await (isEvent ? insertEventReservation : insertParkingReservation)(client, context.id, resourceId);
    if (!reservation) throw new ReservationError("unavailable");
    await consumeReservationCredits(client, reservation.rsv_id);
    const conditions = isEvent ? await eventReservationConditions(client, resourceId, context.id) : null;
    const canCancel = isEvent ? conditions.can_cancel : await parkingReservationIsOpen(client, resourceId);
    if (isEvent ? !conditions.open : !canCancel) throw new ReservationError("unavailable");
    if (isEvent && !conditions.member) throw new ReservationError("membership");
    if (!await lockOwnSession(client, sid, context.id) || !validSession()) throw new ReservationError("authentication");
    await client.query("COMMIT");
    return { ...reservation, starts_at: block.starts_at, ends_at: block.ends_at, can_cancel: canCancel, ...(isEvent ? { resource_title: block.evt_title } : {}) };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505" && ["rsv_confirmed_parking_uq", "rsv_confirmed_event_uq"].includes(error.constraint)) throw new ReservationError("duplicate");
    throw error;
  } finally { client.release(); }
}
