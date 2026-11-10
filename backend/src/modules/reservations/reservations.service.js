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
  listOwnParkingReservations, findOwnParkingReservation } from "./reservations.repository.js";
import { toParkingReservationDetail } from "./reservations.mapper.js";

// Only the resource currently integrated is accepted. Events/rides will add their
// own eligibility checks here when implemented, without adapters or speculative APIs.
const resourceSchema = z.strictObject({ resourceType: z.literal("parking"), resourceId: idSchema });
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

export async function listOwnReservations(context, pagination) {
  const user = await activeReservationUser(context);
  const rows = await listOwnParkingReservations(user.id, pagination);
  return { items: rows.slice(0, pagination.pageSize).map(toParkingReservationDetail),
    pagination: { ...pagination, hasNextPage: rows.length > pagination.pageSize } };
}

export async function getOwnReservation(context, reservationId) {
  const user = await activeReservationUser(context);
  const row = await findOwnParkingReservation(user.id, reservationId);
  if (!row) throw new ReservationError("notFound");
  return toParkingReservationDetail(row);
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

async function runConfirmation(context, sid, { resourceId }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const establishmentId = await findParkingBlockEstablishment(client, resourceId);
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
    const block = await lockParkingBlock(client, establishmentId, resourceId);
    if (!block) {
      // An administrative move may have committed while we waited. Restart from
      // discovery; never take the newly discovered establishment out of order.
      const currentId = await findParkingBlockEstablishment(client, resourceId);
      throw new ReservationError(currentId && currentId !== establishmentId ? "resourceChanged" : "notFound");
    }
    if (!establishments[0]?.est_active || block.pbl_cancelled || !block.before_start) throw new ReservationError("unavailable");
    if (await hasConfirmedParkingReservation(client, context.id, resourceId)) throw new ReservationError("duplicate");
    if (block.confirmed >= block.pbl_capacity) throw new ReservationError("full");
    // Acquire the personal account before evaluating the definitive deadline.
    // I04.6 reuses this lock and remains the sole owner of debit calculations.
    if (!await lockPersonalCreditAccount(client, context.id)) throw new ReservationError("accountNotFound");
    if (!validSession()) throw new ReservationError("authentication");
    const reservation = await insertParkingReservation(client, context.id, resourceId);
    if (!reservation) throw new ReservationError("unavailable");
    await consumeReservationCredits(client, reservation.rsv_id);
    // No administrative operation code exists for personal confirmation: the
    // reservation and its optional consumption provide the functional trace.
    const canCancel = await parkingReservationIsOpen(client, resourceId);
    if (!canCancel) throw new ReservationError("unavailable");
    if (!await lockOwnSession(client, sid, context.id) || !validSession()) throw new ReservationError("authentication");
    await client.query("COMMIT");
    return { ...reservation, starts_at: block.starts_at, ends_at: block.ends_at, can_cancel: canCancel };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505" && error.constraint === "rsv_confirmed_parking_uq") throw new ReservationError("duplicate");
    throw error;
  } finally { client.release(); }
}
