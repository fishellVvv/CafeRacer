import { pool } from "../../db/pool.js";

export async function insertUser(client, { name, lastName, phone, email }, passwordHash) {
  // Defaults grant neither an administrative role nor an establishment assignment.
  const { rows: [row] } = await client.query(`
    INSERT INTO public.users (usr_name, usr_last_name, usr_phone, usr_email, usr_password_hash)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING usr_id
  `, [name, lastName, phone, email, passwordHash]);
  return row.usr_id;
}
export async function findUserByEmail(email) {
  const { rows: [row] } = await pool.query(`
    SELECT usr_id, usr_name, usr_active, usr_administrative_role,
           usr_est_managed_id, usr_password_hash
    FROM public.users WHERE lower(btrim(usr_email)) = lower(btrim($1::text))
  `, [email]);
  return row;
}

export async function findSessionUser(id) {
  const { rows: [row] } = await pool.query(`
    SELECT usr_id, usr_name, usr_active, usr_administrative_role, usr_est_managed_id
    FROM public.users WHERE usr_id = $1
  `, [id]);
  return row;
}
