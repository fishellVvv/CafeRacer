import { hashPassword } from "../../security/passwords.js";
import { insertUser, findOwnProfile, updateOwnProfile } from "./users.repository.js";
import { insertUserCreditAccount } from "../credits/credits.repository.js";
import { pool } from "../../db/pool.js";
import { isSessionContext } from "../auth/auth.service.js";
import { toAccountProfile } from "./users.mapper.js";

export class DuplicateEmailError extends Error {}
export class ProfileAuthenticationError extends Error {}

export async function registerUser(data) {
  const passwordHash = await hashPassword(data.password);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const id = await insertUser(client, data, passwordHash);
    await insertUserCreditAccount(client, id);
    await client.query("COMMIT");
    return id;
  } catch (error) {
    // Do not retry an uncertain COMMIT or expose driver details to the client.
    await client.query("ROLLBACK");
    // The normalized unique index also arbitrates concurrent registrations.
    if (error.code === "23505" && error.constraint === "usr_email_normalized_uq") {
      throw new DuplicateEmailError();
    }
    throw error;
  } finally {
    client.release();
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
