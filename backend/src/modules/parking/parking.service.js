import { pool } from "../../db/pool.js";
import { currentSessionUser, isSessionContext } from "../auth/auth.service.js";
import { findSessionUser, lockAdministrationUserSet } from "../users/users.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordParkingChange, recordParkingCancellation } from "../audit/audit.service.js";
import { findParkingEstablishment, lockParkingEstablishments, listParkingBlocks, findParkingBlock,
  lockParkingBlock, listConfirmedParkingReservations, cancelParkingIfOpen, cancelParkingReservations, parkingBeforeEnd, parkingIntervalIsOrdered, sameParkingSchedule, insertParkingBlock, updateParkingBlock } from "./parking.repository.js";
import { lockReservationAccounts } from "../activities/activities.repository.js";
import { refundReservationCredits } from "../credits/credits.service.js";
import { toParkingBlock } from "./parking.mapper.js";

export class ParkingError extends Error {
  constructor(reason) { super(reason); this.reason = reason; }
}

async function activeParkingUser(context) {
  const user = await currentSessionUser(context);
  if (!user) {
    if (isSessionContext(context) && (await findSessionUser(context.id))?.usr_active === false) throw new ParkingError("forbidden");
    throw new ParkingError("authentication");
  }
  return user;
}

function authorizeManagement(user, establishmentId) {
  if (user.administrativeRole !== "general_administrator" &&
      !(user.administrativeRole === "establishment_manager" && user.managedEstablishmentId === establishmentId)) {
    throw new ParkingError("forbidden");
  }
}

export async function getParkingAvailability(context, establishmentId, date) {
  await activeParkingUser(context);
  const establishment = await findParkingEstablishment(establishmentId);
  if (!establishment?.est_active) throw new ParkingError("notFound");
  return { items: (await listParkingBlocks(establishmentId, date)).map(toParkingBlock) };
}

export async function getManagedParking(context, establishmentId, blockId = null) {
  authorizeManagement(await activeParkingUser(context), establishmentId);
  if (!await findParkingEstablishment(establishmentId)) throw new ParkingError("notFound");
  if (blockId === null) return { items: (await listParkingBlocks(establishmentId)).map(toParkingBlock) };
  const row = await findParkingBlock(establishmentId, blockId);
  if (!row) throw new ParkingError("notFound");
  return toParkingBlock(row);
}

export async function saveParkingBlock(context, sid, establishmentId, changes, blockId = null) {
  authorizeManagement(await activeParkingUser(context), establishmentId);
  if (Object.hasOwn(changes, "establishmentId") && context.administrativeRole !== "general_administrator") throw new ParkingError("forbidden");
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    // Known URL source and proposed destination precede the actor/session and resource.
    // SHARE allows concurrent creations; GiST remains the overlap arbiter.
    const establishments = await lockParkingEstablishments(client, [establishmentId, changes.establishmentId ?? establishmentId]);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    authorizeManagement(context, establishmentId);
    if (!establishments.some(row => row.est_id === establishmentId)) throw new ParkingError("notFound");
    const previous = blockId === null ? null : await lockParkingBlock(client, establishmentId, blockId);
    if (blockId !== null && !previous) throw new ParkingError("notFound");
    if (previous && (previous.pbl_cancelled || !await parkingBeforeEnd(client, blockId))) throw new ParkingError("conflict");
    const before = previous ? toParkingBlock(previous) : null;
    const data = { establishmentId, ...before, ...changes };
    if (!establishments.some(row => row.est_id === data.establishmentId)) throw new ParkingError("invalidDestination");
    if (!await parkingIntervalIsOrdered(client, data.startsAt, data.endsAt)) throw new ParkingError("invalidInterval");
    if (previous?.confirmed && (data.capacity < previous.confirmed ||
        data.establishmentId !== before.establishmentId || data.creditCost !== before.creditCost)) throw new ParkingError("conflict");
    // Compare instants in PostgreSQL, including microseconds and equivalent offsets.
    if (previous?.confirmed && !await sameParkingSchedule(client, before, data)) throw new ParkingError("conflict");
    if (blockId === null) blockId = await insertParkingBlock(client, establishmentId, data);
    else if (!await updateParkingBlock(client, blockId, data)) throw new ParkingError("conflict");
    const result = toParkingBlock(await findParkingBlock(data.establishmentId, blockId, client));
    await recordParkingChange(client, context.id, before, result);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23P01" && error.constraint === "pbl_no_active_overlap") throw new ParkingError("conflict");
    if (error instanceof ProfileAuthenticationError) {
      if ((await findSessionUser(context.id))?.usr_active === false) throw new ParkingError("forbidden");
      throw new ParkingError("authentication");
    }
    throw error;
  } finally { client.release(); }
}

class ParkingCancellationRootsChanged extends Error {}

export async function cancelParkingBlock(context, sid, establishmentId, blockId) {
  authorizeManagement(await activeParkingUser(context), establishmentId);
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const establishments = await lockParkingEstablishments(client, [establishmentId]);
      const discovered = await listConfirmedParkingReservations(client, blockId);
      const users = [...new Set([context.id, ...discovered.map(row => row.rsv_usr_id)])]
        .sort((a, b) => BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0);
      await lockAdministrationUserSet(client, users);
      const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
      authorizeManagement(context, establishmentId);
      if (!establishments.length) throw new ParkingError("notFound");
      const block = await lockParkingBlock(client, establishmentId, blockId);
      if (!block) throw new ParkingError("notFound");
      const confirmed = await listConfirmedParkingReservations(client, blockId, true);
      if (confirmed.some(row => !users.includes(row.rsv_usr_id))) throw new ParkingCancellationRootsChanged();
      const affectedUsers = [...new Set(confirmed.map(row => row.rsv_usr_id))];
      const accounts = await lockReservationAccounts(client, affectedUsers);
      if (accounts.length !== affectedUsers.length) throw new Error("Missing reservation credit account");
      if (!await cancelParkingIfOpen(client, establishmentId, blockId)) throw new ParkingError("conflict");
      const cancelled = await cancelParkingReservations(client, blockId);
      if (cancelled.length !== confirmed.length) throw new Error("Reservation set changed during cancellation");
      for (const row of cancelled) await refundReservationCredits(client, row.rsv_id);
      await recordParkingCancellation(client, context.id, blockId);
      if (!await parkingBeforeEnd(client, blockId)) throw new ParkingError("conflict");
      if (!validSession()) throw new ProfileAuthenticationError();
      const result = toParkingBlock(await findParkingBlock(establishmentId, blockId, client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if (error instanceof ProfileAuthenticationError) {
        if ((await findSessionUser(context.id))?.usr_active === false) throw new ParkingError("forbidden");
        throw new ParkingError("authentication");
      }
      if (error instanceof ParkingCancellationRootsChanged || ["40001", "40P01"].includes(error.code)) {
        if (attempt < 2) continue;
        throw new ParkingError("conflict");
      }
      throw error;
    } finally { client.release(); }
  }
}
