export async function lockLoginUser(client, candidate, email) {
  const { rows: [row] } = await client.query(`
    SELECT usr_id,usr_name,usr_administrative_role,usr_est_managed_id
    FROM public.users WHERE usr_id=$1 AND usr_active=true
      AND lower(btrim(usr_email))=lower(btrim($2::text)) AND usr_password_hash=$3
    FOR UPDATE
  `, [candidate.usr_id, email, candidate.usr_password_hash]);
  return row;
}

export async function insertAuthenticatedSession(client, sid, session) {
  const expires = Math.ceil(new Date(session.cookie.expires).getTime() / 1000);
  // A freshly regenerated SID must be new. No UPSERT can resurrect an invalidated SID.
  await client.query(`INSERT INTO public.http_sessions (sid,sess,expire)
    VALUES ($1,$2::json,to_timestamp($3))`, [sid, JSON.stringify(session), expires]);
}

export async function deleteSession(client, sid) {
  await client.query("DELETE FROM public.http_sessions WHERE sid=$1", [sid]);
}
