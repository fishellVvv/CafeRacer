import { randomBytes } from "node:crypto";
import { findUserByEmail, findSessionUser } from "../users/users.repository.js";
import { hashPassword, verifyPassword } from "../../security/passwords.js";
import { pool } from "../../db/pool.js";
import { lockLoginUser } from "./auth.repository.js";

export class InvalidCredentialsError extends Error {}

const toSessionUser = user => ({ id: user.usr_id, name: user.usr_name,
  administrativeRole: user.usr_administrative_role, managedEstablishmentId: user.usr_est_managed_id });
let dummyHash;

export async function authenticate({ email, password }, establishSession, transactionClient) {
  // One process-local random dummy hash prevents skipping Argon2 for unknown accounts.
  // Initialize on the first attempt, whether or not the account exists. Never persist it.
  dummyHash ??= hashPassword(randomBytes(32).toString("base64url"));
  const [user, fallback] = await Promise.all([findUserByEmail(email, transactionClient), dummyHash]);
  const matches = await verifyPassword(user?.usr_password_hash ?? fallback, password);
  if (!matches || !user?.usr_active) throw new InvalidCredentialsError();
  const client = transactionClient ?? await pool.connect();
  try {
    if (!transactionClient) await client.query("BEGIN");
    // Serialize session creation with credential changes; recheck after any lock wait.
    const current = await lockLoginUser(client, user, email);
    if (!current) throw new InvalidCredentialsError();
    const context = toSessionUser(current);
    await establishSession(context, client);
    if (!transactionClient) await client.query("COMMIT");
    return context;
  } catch (error) {
    if (!transactionClient) await client.query("ROLLBACK");
    throw error;
  } finally { if (!transactionClient) client.release(); }
}

export function isSessionContext(previous) {
  const identifier = value => typeof value === "string" && /^[1-9]\d{0,18}$/u.test(value) && BigInt(value) <= 9223372036854775807n;
  return Boolean(previous && identifier(previous.id) &&
    [null, "establishment_manager", "general_administrator"].includes(previous.administrativeRole) &&
    (previous.managedEstablishmentId === null ||
      (previous.administrativeRole === "establishment_manager" && identifier(previous.managedEstablishmentId))));
}

export async function currentSessionUser(previous) {
  if (!isSessionContext(previous)) return null;
  const user = await findSessionUser(previous.id);
  if (!user?.usr_active) return null;
  const current = toSessionUser(user);
  // Do not silently upgrade an old session after an administrative context change.
  if (current.administrativeRole !== previous.administrativeRole ||
      current.managedEstablishmentId !== previous.managedEstablishmentId) return null;
  return current;
}
