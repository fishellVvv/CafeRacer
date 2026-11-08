import { hashPassword, verifyPassword } from "../../security/passwords.js";
import { insertUser, findOwnProfile, updateOwnProfile, lockOwnCredentials, lockOwnSession, updateOwnEmail, updateOwnPassword, deleteUserSessions, findAdminUsers, findAdminUser } from "./users.repository.js";
import { insertUserCreditAccount } from "../credits/credits.repository.js";
import { pool } from "../../db/pool.js";
import { isSessionContext } from "../auth/auth.service.js";
import { toAccountProfile, toAdminUser } from "./users.mapper.js";
import { sessionDeadline } from "../../security/session-lifetime.js";

export class DuplicateEmailError extends Error {}
export class ProfileAuthenticationError extends Error {}
export class IncorrectPasswordError extends Error {}

export async function listUsers(pagination) {
  const rows = await findAdminUsers(pagination);
  return { items: rows.slice(0, pagination.pageSize).map(toAdminUser),
    pagination: { ...pagination, hasNextPage: rows.length > pagination.pageSize } };
}

export async function getUser(id) {
  const row = await findAdminUser(id);
  return row ? toAdminUser(row) : null;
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
