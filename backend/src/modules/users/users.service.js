import { hashPassword, verifyPassword } from "../../security/passwords.js";
import { insertUser, findOwnProfile, updateOwnProfile, lockOwnCredentials, lockOwnSession, updateOwnEmail, updateOwnPassword, deleteUserSessions, findAdminUsers, findAdminUser, lockAdministrationUsers, lockManagedEstablishment, updateAdministration, activateUser, deactivateUser } from "./users.repository.js";
import { recordAdministrationChange, recordAccountActivation, recordAccountDeactivation } from "../audit/audit.service.js";
import { insertUserCreditAccount, lockPersonalCreditAccount } from "../credits/credits.repository.js";
import { pool } from "../../db/pool.js";
import { isSessionContext } from "../auth/auth.service.js";
import { toAccountProfile, toAdminUser } from "./users.mapper.js";
import { sessionDeadline } from "../../security/session-lifetime.js";
import { lockParkingEstablishments } from "../parking/parking.repository.js";
import { lockManagedRoute } from "../routes/routes.repository.js";
import { findAccountDeactivationRoots, lockAccountDeactivationResources, cancelAccountReservations } from "../reservations/reservations.repository.js";
import { refundReservationCredits } from "../credits/credits.service.js";

export class DuplicateEmailError extends Error {}
export class ProfileAuthenticationError extends Error {}
export class IncorrectPasswordError extends Error {}
export class AdministrationConflictError extends Error {}
export class UserNotFoundError extends Error {}
export class InvalidEstablishmentError extends Error {}
export class AccountAlreadyActiveError extends Error {}
export class AccountAlreadyInactiveError extends Error {}
class AccountRootsChanged extends Error {}

export async function listUsers(query) {
  const { page, pageSize } = query;
  const rows = await findAdminUsers(query);
  return { items: rows.slice(0, pageSize).map(toAdminUser),
    pagination: { page, pageSize, hasNextPage: rows.length > pageSize } };
}

export async function getUser(id) {
  const row = await findAdminUser(id);
  return row ? toAdminUser(row) : null;
}

export async function lockAdministrativeContext(client, context, sid, targetId) {
  const rows = await lockAdministrationUsers(client, context.id, targetId);
  const actor = rows.find(row => row.usr_id === context.id);
  if (!actor?.usr_active || actor.usr_administrative_role !== context.administrativeRole ||
      actor.usr_est_managed_id !== context.managedEstablishmentId) throw new ProfileAuthenticationError();
  const session = await lockOwnSession(client, sid, context.id);
  const validSession = () => session?.authenticatedAt !== undefined && isSessionContext(session.user) &&
    session.user.administrativeRole === context.administrativeRole &&
    session.user.managedEstablishmentId === context.managedEstablishmentId && Date.now() < sessionDeadline(session);
  if (!validSession()) throw new ProfileAuthenticationError();
  const target = rows.find(row => row.usr_id === targetId);
  if (!target) throw new UserNotFoundError();
  return { actor, target, validSession };
}

export async function activateAccount(context, sid, targetId) {
  if (!isSessionContext(context) || context.administrativeRole !== "general_administrator") throw new ProfileAuthenticationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { actor, target, validSession } = await lockAdministrativeContext(client, context, sid, targetId);
    if (target.usr_active) throw new AccountAlreadyActiveError();
    const updated = toAdminUser(await activateUser(client, targetId));
    // A residual SID from before deactivation must not regain access on activation.
    await deleteUserSessions(client, targetId);
    await recordAccountActivation(client, actor.usr_id, targetId);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return updated;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function deactivateAccount(context, sid, targetId) {
  if (!isSessionContext(context) || context.administrativeRole !== "general_administrator") throw new ProfileAuthenticationError();
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const discovered = await findAccountDeactivationRoots(client, targetId);
      const keys = row => [row.rsv_id, row.rsv_evt_id, row.rsv_ord_id, row.rsv_pbl_id, row.establishment_id, row.ord_rte_id].join(":");
      const known = new Set(discovered.map(keys));
      await lockParkingEstablishments(client, [...new Set(discovered.map(row => row.establishment_id))]);
      const { actor, target, validSession } = await lockAdministrativeContext(client, context, sid, targetId);
      if (actor.usr_id === target.usr_id) throw new AdministrationConflictError();
      if (!target.usr_active) throw new AccountAlreadyInactiveError();
      let current = await findAccountDeactivationRoots(client, targetId);
      if (current.some(row => !known.has(keys(row)))) throw new AccountRootsChanged();
      const routeIds = [...new Set(current.map(row => row.ord_rte_id).filter(Boolean))]
        .sort((a, b) => BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0);
      for (const id of routeIds) await lockManagedRoute(client, id);
      await lockAccountDeactivationResources(client, current);
      current = await findAccountDeactivationRoots(client, targetId);
      if (current.some(row => !known.has(keys(row)))) throw new AccountRootsChanged();
      if (current.length && !await lockPersonalCreditAccount(client, targetId)) throw new Error("Missing reservation credit account");
      const cancelled = await cancelAccountReservations(client, targetId, current.map(row => row.rsv_id));
      for (const row of cancelled) await refundReservationCredits(client, row.rsv_id);
      const result = toAdminUser(await deactivateUser(client, targetId));
      await deleteUserSessions(client, targetId);
      await recordAccountDeactivation(client, actor.usr_id, targetId);
      if (!validSession()) throw new ProfileAuthenticationError();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error instanceof AccountRootsChanged || ["40001", "40P01"].includes(error.code)) && attempt < 2) continue;
      if (error instanceof AccountRootsChanged || ["40001", "40P01"].includes(error.code)) throw new AdministrationConflictError();
      throw error;
    } finally { client.release(); }
  }
}

export async function changeAdministration(context, sid, targetId, changes) {
  if (!isSessionContext(context) || context.administrativeRole !== "general_administrator") throw new ProfileAuthenticationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Establishments precede users; KEY SHARE also protects the assignment's FK.
    const establishmentExists = changes.managedEstablishmentId === null ||
      await lockManagedEstablishment(client, changes.managedEstablishmentId);
    const { actor, target, validSession } = await lockAdministrativeContext(client, context, sid, targetId);
    if (context.id === targetId && changes.administrativeRole !== "general_administrator") throw new AdministrationConflictError();
    if (!establishmentExists) throw new InvalidEstablishmentError();
    const previous = toAdminUser(target);
    let updated = previous;
    if (previous.administrativeRole !== changes.administrativeRole || previous.managedEstablishmentId !== changes.managedEstablishmentId) {
      // The locked, distinct active actor remains a general administrator. This is
      // the surviving administrator even when competing administrators demote each other.
      updated = toAdminUser(await updateAdministration(client, targetId, changes));
      await deleteUserSessions(client, targetId);
      await recordAdministrationChange(client, actor.usr_id, previous, updated);
    }
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return updated;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function registerUser(data, transactionClient) {
  const passwordHash = await hashPassword(data.password);
  const client = transactionClient ?? await pool.connect();
  try {
    if (!transactionClient) await client.query("BEGIN");
    const id = await insertUser(client, data, passwordHash);
    await insertUserCreditAccount(client, id);
    if (!transactionClient) await client.query("COMMIT");
    return id;
  } catch (error) {
    // Do not retry an uncertain COMMIT or expose driver details to the client.
    if (!transactionClient) await client.query("ROLLBACK");
    // The normalized unique index also arbitrates concurrent registrations.
    if (error.code === "23505" && error.constraint === "usr_email_normalized_uq") {
      throw new DuplicateEmailError();
    }
    throw error;
  } finally {
    if (!transactionClient) client.release();
  }
}

export async function getProfile(context) {
  if (!isSessionContext(context)) throw new ProfileAuthenticationError();
  const row = await findOwnProfile(context);
  if (!row) throw new ProfileAuthenticationError();
  return toAccountProfile(row);
}

export async function editProfile(context, changes, synchronizeSession) {
  if (!isSessionContext(context)) throw new ProfileAuthenticationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const row = await updateOwnProfile(client, context, changes);
    if (!row) throw new ProfileAuthenticationError();
    const profile = toAccountProfile(row);
    // The HTTP adapter synchronizes technical session state using this same connection.
    await synchronizeSession(profile, client);
    await client.query("COMMIT");
    return profile;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function changeEmail(context, sid, { currentPassword, newEmail }) {
  return toAccountProfile(await changeCredentials(context, sid, currentPassword,
    client => updateOwnEmail(client, context.id, newEmail)));
}

export async function changePassword(context, sid, { currentPassword, newPassword }) {
  await changeCredentials(context, sid, currentPassword, async client => {
    const hash = await hashPassword(newPassword);
    await updateOwnPassword(client, context.id, hash);
  });
}

// Both credential changes share the same authorization, lock order and atomic revocation.
async function changeCredentials(context, sid, currentPassword, update) {
  if (!isSessionContext(context)) throw new ProfileAuthenticationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Same user-first order as login/profile; concurrent logout cannot resurrect this SID.
    const owner = await lockOwnCredentials(client, context);
    if (!owner) throw new ProfileAuthenticationError();
    const session = await lockOwnSession(client, sid, context.id);
    if (!session || session.authenticatedAt === undefined || !isSessionContext(session.user) ||
        session.user.administrativeRole !== context.administrativeRole ||
        session.user.managedEstablishmentId !== context.managedEstablishmentId ||
        Date.now() >= sessionDeadline(session)) throw new ProfileAuthenticationError();
    if (!await verifyPassword(owner.usr_password_hash, currentPassword)) throw new IncorrectPasswordError();
    const updated = await update(client);
    if (Date.now() >= sessionDeadline(session)) throw new ProfileAuthenticationError();
    await deleteUserSessions(client, context.id);
    await client.query("COMMIT");
    return updated;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505" && error.constraint === "usr_email_normalized_uq") throw new DuplicateEmailError();
    throw error;
  } finally { client.release(); }
}
