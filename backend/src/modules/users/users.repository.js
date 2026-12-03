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
export async function findUserByEmail(email, client = pool) {
  const { rows: [row] } = await client.query(`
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

const adminUserColumns = `usr_id, usr_name, usr_last_name, usr_phone, usr_email,
  usr_active, usr_administrative_role, usr_est_managed_id`;

export async function findAdminUsers({ page, pageSize, search, role, status }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  const params = [pageSize + 1, offset];
  const filters = [];
  if (search !== undefined) {
    // strpos treats percent signs, underscores and backslashes as literal text.
    const term = `lower($${params.push(search)}::text)`;
    filters.push(`(strpos(lower(usr_name), ${term}) > 0
      OR strpos(lower(usr_last_name), ${term}) > 0
      OR strpos(lower(usr_name || ' ' || usr_last_name), ${term}) > 0
      OR strpos(lower(usr_email), ${term}) > 0)`);
  }
  if (role === "none") filters.push("usr_administrative_role IS NULL");
  else if (role !== undefined) filters.push(`usr_administrative_role = $${params.push(role)}`);
  if (status !== undefined) filters.push(`usr_active = $${params.push(status === "active")}`);
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const { rows } = await pool.query(`SELECT ${adminUserColumns} FROM public.users
    ${where}
    ORDER BY usr_id ASC LIMIT $1 OFFSET $2`, params);
  return rows;
}

export async function findAdminUser(id) {
  const { rows: [row] } = await pool.query(`SELECT ${adminUserColumns}
    FROM public.users WHERE usr_id=$1`, [id]);
  return row;
}

export async function lockAdministrationUserSet(client, userIds) {
  const { rows } = await client.query(`SELECT ${adminUserColumns} FROM public.users
    WHERE usr_id=ANY($1::bigint[]) ORDER BY usr_id ASC FOR UPDATE`, [userIds]);
  return rows;
}

export async function lockAdministrationUsers(client, actorId, targetId) {
  // All user locks precede session locks, as in login and credential changes.
  const { rows } = await client.query(`SELECT ${adminUserColumns} FROM public.users
    WHERE usr_id=ANY($1::bigint[]) ORDER BY usr_id ASC FOR UPDATE`, [[actorId, targetId]]);
  return rows;
}

export async function lockManagedEstablishment(client, id) {
  const { rowCount } = await client.query("SELECT est_id FROM public.establishments WHERE est_id=$1 FOR KEY SHARE", [id]);
  return rowCount === 1;
}

export async function updateAdministration(client, id, { administrativeRole, managedEstablishmentId }) {
  const { rows: [row] } = await client.query(`UPDATE public.users
    SET usr_administrative_role=$2,usr_est_managed_id=$3 WHERE usr_id=$1
    RETURNING ${adminUserColumns}`, [id, administrativeRole, managedEstablishmentId]);
  return row;
}

export async function activateUser(client, id) {
  const { rows: [row] } = await client.query(`UPDATE public.users SET usr_active=true
    WHERE usr_id=$1 RETURNING ${adminUserColumns}`, [id]);
  return row;
}

export async function deactivateUser(client, id) {
  const { rows: [row] } = await client.query(`UPDATE public.users SET usr_active=false
    WHERE usr_id=$1 RETURNING ${adminUserColumns}`, [id]);
  return row;
}

export async function findOwnProfile(context) {
  const { rows: [row] } = await pool.query(`
    SELECT usr_id, usr_name, usr_last_name, usr_phone, usr_email
    FROM public.users WHERE usr_id=$1 AND usr_active=true
      AND usr_administrative_role IS NOT DISTINCT FROM $2::text
      AND usr_est_managed_id IS NOT DISTINCT FROM $3::bigint
  `, [context.id, context.administrativeRole, context.managedEstablishmentId]);
  return row;
}

export async function updateOwnProfile(client, context, changes) {
  const { rows: [row] } = await client.query(`
    UPDATE public.users SET usr_name=COALESCE($4::text,usr_name),
      usr_last_name=COALESCE($5::text,usr_last_name), usr_phone=COALESCE($6::text,usr_phone)
    WHERE usr_id=$1 AND usr_active=true
      AND usr_administrative_role IS NOT DISTINCT FROM $2::text
      AND usr_est_managed_id IS NOT DISTINCT FROM $3::bigint
    RETURNING usr_id, usr_name, usr_last_name, usr_phone, usr_email
  `, [context.id, context.administrativeRole, context.managedEstablishmentId,
    changes.name ?? null, changes.lastName ?? null, changes.phone ?? null]);
  return row;
}

export async function updateProfileSession(client, sid, session) {
  // Match connect-pg-simple's JSON and timestamp representation, but never UPSERT.
  // A competing logout either deletes after this transaction or makes it roll back.
  const expires = Math.ceil(new Date(session.cookie.expires).getTime() / 1000);
  const { rowCount } = await client.query(`
    UPDATE public.http_sessions SET sess=$1::json,expire=to_timestamp($2)
    WHERE sid=$3 AND sess->'user'->>'id'=$4 AND expire>=to_timestamp($5)
  `, [JSON.stringify(session), expires, sid, session.user.id, Math.floor(Date.now() / 1000)]);
  return rowCount === 1;
}

export async function lockOwnCredentials(client, context) {
  const { rows: [row] } = await client.query(`
    SELECT usr_id,usr_password_hash FROM public.users
    WHERE usr_id=$1 AND usr_active=true
      AND usr_administrative_role IS NOT DISTINCT FROM $2::text
      AND usr_est_managed_id IS NOT DISTINCT FROM $3::bigint
    FOR UPDATE
  `, [context.id, context.administrativeRole, context.managedEstablishmentId]);
  return row;
}

export async function lockOwnSession(client, sid, userId) {
  const { rows: [row] } = await client.query(`
    SELECT sess FROM public.http_sessions WHERE sid=$1 AND sess->'user'->>'id'=$2
      AND expire>=to_timestamp($3) FOR UPDATE
  `, [sid, userId, Math.floor(Date.now() / 1000)]);
  return row?.sess;
}

export async function updateOwnEmail(client, userId, email) {
  // Called only while holding the active owner's row and current session locks.
  const { rows: [row] } = await client.query(`
    UPDATE public.users SET usr_email=$2 WHERE usr_id=$1
    RETURNING usr_id,usr_name,usr_last_name,usr_phone,usr_email
  `, [userId, email]);
  return row;
}

export async function deleteUserSessions(client, userId) {
  await client.query("DELETE FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [userId]);
}

export async function updateOwnPassword(client, userId, passwordHash) {
  // The credential transaction has already locked and authorized the active owner.
  await client.query("UPDATE public.users SET usr_password_hash=$2 WHERE usr_id=$1", [userId, passwordHash]);
}
