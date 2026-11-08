export async function insertUser(client, { name, lastName, phone, email }, passwordHash) {
  // Defaults grant neither an administrative role nor an establishment assignment.
  const { rows: [row] } = await client.query(`
    INSERT INTO public.users (usr_name, usr_last_name, usr_phone, usr_email, usr_password_hash)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING usr_id
  `, [name, lastName, phone, email, passwordHash]);
  return row.usr_id;
}
