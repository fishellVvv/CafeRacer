export async function hasConfirmedParkingReservation(client, userId, blockId) {
  return (await client.query(`SELECT EXISTS (SELECT 1 FROM public.reservations
    WHERE rsv_usr_id=$1 AND rsv_pbl_id=$2 AND rsv_status='confirmed') AS found`, [userId, blockId])).rows[0].found;
}

export async function insertParkingReservation(client, userId, blockId) {
  // The caller holds the establishment, holder/session, resource and account locks.
  // Use authoritative resource values and a fresh PostgreSQL clock after all waits.
  return (await client.query(`INSERT INTO public.reservations
    (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
    SELECT $1,pbl_id,pbl_est_id,clock_timestamp(),'confirmed',pbl_credit_cost
    FROM public.parking_blocks WHERE pbl_id=$2 AND NOT pbl_cancelled AND clock_timestamp()<pbl_starts_at
    RETURNING *`, [userId, blockId])).rows[0];
}

export async function parkingReservationIsOpen(client, blockId) {
  return (await client.query(`SELECT NOT pbl_cancelled AND clock_timestamp()<pbl_starts_at AS open
    FROM public.parking_blocks WHERE pbl_id=$1`, [blockId])).rows[0]?.open === true;
}
