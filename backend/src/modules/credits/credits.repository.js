export async function insertUserCreditAccount(client, userId) {
  await client.query(`
    INSERT INTO public.credit_accounts (cac_usr_id, cac_balance)
    VALUES ($1, 0)
  `, [userId]);
}
