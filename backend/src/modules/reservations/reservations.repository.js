import { pool } from "../../db/pool.js";

// Only parking is integrated for now. No establishment-state filter applies to
// personal history, and the historical establishment never comes from the block.
const ownParkingSelection = `SELECT reservation.*,
    to_char(block.pbl_starts_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS starts_at,
    to_char(block.pbl_ends_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ends_at,
    (reservation.rsv_status='confirmed' AND statement_timestamp()<block.pbl_starts_at) AS can_cancel
  FROM public.reservations reservation
  JOIN public.parking_blocks block ON block.pbl_id=reservation.rsv_pbl_id
  WHERE reservation.rsv_usr_id=$1`;

export async function listOwnParkingReservations(userId, { page, pageSize }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  return (await pool.query(`${ownParkingSelection}
    ORDER BY reservation.rsv_confirmed_at DESC,reservation.rsv_id DESC LIMIT $2 OFFSET $3`,
  [userId, pageSize + 1, offset])).rows;
}

export async function findOwnParkingReservation(userId, reservationId) {
  return (await pool.query(`${ownParkingSelection} AND reservation.rsv_id=$2`, [userId, reservationId])).rows[0];
}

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
