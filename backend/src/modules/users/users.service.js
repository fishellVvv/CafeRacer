import { hashPassword } from "../../security/passwords.js";
import { insertUser } from "./users.repository.js";
import { insertUserCreditAccount } from "../credits/credits.repository.js";
import { pool } from "../../db/pool.js";

export class DuplicateEmailError extends Error {}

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
