import { pool } from "../../db/pool.js";
import { confirmedParkingCount } from "./parkingAvailability.js";

// Preserve PostgreSQL microseconds: pg's default Date parser truncates to milliseconds.
const columns = `p.pbl_id,p.pbl_est_id,p.pbl_capacity,p.pbl_credit_cost,p.pbl_cancelled,e.est_active,
  to_char(p.pbl_starts_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS starts_at,
  to_char(p.pbl_ends_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ends_at,
  p.pbl_starts_at > clock_timestamp() AS before_start,
  ${confirmedParkingCount("p")} AS confirmed`;

export async function findParkingEstablishment(id, client = pool) {
  return (await client.query("SELECT est_id,est_active FROM public.establishments WHERE est_id=$1", [id])).rows[0];
}

// Root discovery only; confirmation must lock and revalidate this relationship.
export async function findParkingBlockEstablishment(client, blockId) {
  return (await client.query("SELECT pbl_est_id FROM public.parking_blocks WHERE pbl_id=$1", [blockId])).rows[0]?.pbl_est_id;
}

export async function lockParkingEstablishments(client, ids) {
  return (await client.query(`SELECT est_id,est_active FROM public.establishments
    WHERE est_id=ANY($1::bigint[]) ORDER BY est_id FOR SHARE`, [ids])).rows;
}

export async function listParkingBlocks(establishmentId, date = null, client = pool) {
  const { rows } = await client.query(`SELECT ${columns} FROM public.parking_blocks p
    JOIN public.establishments e ON e.est_id=p.pbl_est_id WHERE p.pbl_est_id=$1
    ${date === null ? "" : `AND NOT p.pbl_cancelled AND e.est_active
      AND (p.pbl_starts_at AT TIME ZONE 'Europe/Madrid')::date=$2::date`}
    ORDER BY p.pbl_starts_at ${date === null ? "DESC" : "ASC"},p.pbl_id ASC`, date === null ? [establishmentId] : [establishmentId, date]);
  return rows;
}

export async function findParkingBlock(establishmentId, blockId, client = pool) {
  return (await client.query(`SELECT ${columns} FROM public.parking_blocks p
    JOIN public.establishments e ON e.est_id=p.pbl_est_id WHERE p.pbl_est_id=$1 AND p.pbl_id=$2`,
  [establishmentId, blockId])).rows[0];
}

export async function lockParkingBlock(client, establishmentId, blockId) {
  const { rowCount } = await client.query(`SELECT pbl_id FROM public.parking_blocks
    WHERE pbl_est_id=$1 AND pbl_id=$2 FOR UPDATE`, [establishmentId, blockId]);
  // A separate READ COMMITTED statement sees reservations committed during the lock wait.
  return rowCount ? findParkingBlock(establishmentId, blockId, client) : null;
}

export async function parkingIntervalIsOrdered(client, startsAt, endsAt) {
  return (await client.query("SELECT $1::timestamptz < $2::timestamptz AS ordered", [startsAt, endsAt])).rows[0].ordered;
}

export async function sameParkingSchedule(client, before, after) {
  return (await client.query(`SELECT $1::timestamptz=$2::timestamptz
    AND $3::timestamptz=$4::timestamptz AS same`,
  [before.startsAt, after.startsAt, before.endsAt, after.endsAt])).rows[0].same;
}

export async function insertParkingBlock(client, establishmentId, data) {
  return (await client.query(`INSERT INTO public.parking_blocks
    (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
    VALUES ($1,$2,$3,$4,$5,false) RETURNING pbl_id`,
  [establishmentId, data.startsAt, data.endsAt, data.capacity, data.creditCost])).rows[0].pbl_id;
}

export async function updateParkingBlock(client, blockId, data) {
  return (await client.query(`UPDATE public.parking_blocks SET pbl_est_id=$2,pbl_starts_at=$3,
    pbl_ends_at=$4,pbl_capacity=$5,pbl_credit_cost=$6 WHERE pbl_id=$1 AND pbl_ends_at>clock_timestamp() RETURNING pbl_id`,
  [blockId, data.establishmentId, data.startsAt, data.endsAt, data.capacity, data.creditCost])).rowCount === 1;
}

export async function listConfirmedParkingReservations(client, blockId, lock = false) {
  return (await client.query(`SELECT rsv_id,rsv_usr_id FROM public.reservations WHERE rsv_pbl_id=$1 AND rsv_status='confirmed'
    ORDER BY rsv_id ASC${lock ? " FOR UPDATE" : ""}`, [blockId])).rows;
}

export async function cancelParkingIfOpen(client, establishmentId, blockId) {
  return (await client.query(`UPDATE public.parking_blocks SET pbl_cancelled=true
    WHERE pbl_id=$1 AND pbl_est_id=$2 AND NOT pbl_cancelled AND pbl_ends_at>clock_timestamp() RETURNING pbl_id`, [blockId, establishmentId])).rowCount === 1;
}

export async function cancelParkingReservations(client, blockId) {
  return (await client.query(`UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),
    rsv_cancellation_origin='resource_cancellation',rsv_usr_cancelled_by_id=NULL
    WHERE rsv_pbl_id=$1 AND rsv_status='confirmed' RETURNING rsv_id`, [blockId])).rows;
}

export async function parkingBeforeEnd(client, blockId) {
  return (await client.query("SELECT pbl_ends_at>clock_timestamp() AS open FROM public.parking_blocks WHERE pbl_id=$1", [blockId])).rows[0]?.open === true;
}
