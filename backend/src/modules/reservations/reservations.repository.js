import { pool } from "../../db/pool.js";

// One global result set preserves ordering and pagination across supported resources.
// Personal history remains visible regardless of establishment or publication state.
const reservationSelection = `SELECT reservation.*, COALESCE(event.evt_title,ride.ord_title) AS resource_title,
    to_char(COALESCE(block.pbl_starts_at,event.evt_starts_at,ride.ord_starts_at) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS starts_at,
    to_char(COALESCE(block.pbl_ends_at,event.evt_expected_end_at,ride.ord_expected_end_at) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ends_at,
    (reservation.rsv_status='confirmed' AND CASE
      WHEN block.pbl_id IS NOT NULL THEN statement_timestamp()<block.pbl_starts_at
      ELSE statement_timestamp()<=COALESCE(event.evt_starts_at,ride.ord_starts_at) - interval '24 hours' END) AS can_cancel
  FROM public.reservations reservation
  LEFT JOIN public.parking_blocks block ON block.pbl_id=reservation.rsv_pbl_id
  LEFT JOIN public.events event ON event.evt_id=reservation.rsv_evt_id
  LEFT JOIN public.organized_rides ride ON ride.ord_id=reservation.rsv_ord_id`;
const ownSelection = `${reservationSelection} WHERE reservation.rsv_usr_id=$1 AND (block.pbl_id IS NOT NULL OR event.evt_id IS NOT NULL OR ride.ord_id IS NOT NULL)`;

export async function listOwnReservations(userId, { page, pageSize }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  return (await pool.query(`${ownSelection}
    ORDER BY reservation.rsv_confirmed_at DESC,reservation.rsv_id DESC LIMIT $2 OFFSET $3`,
  [userId, pageSize + 1, offset])).rows;
}

export async function findOwnReservation(userId, reservationId, client = pool) {
  return (await client.query(`${ownSelection} AND reservation.rsv_id=$2`, [userId, reservationId])).rows[0];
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

export async function findEventEstablishment(client, id) {
  return (await client.query("SELECT evt_est_id FROM public.events WHERE evt_id=$1", [id])).rows[0]?.evt_est_id;
}

export async function lockReservationEvent(client, id) {
  const locked = await client.query("SELECT evt_id FROM public.events WHERE evt_id=$1 FOR UPDATE", [id]);
  if (!locked.rowCount) return null;
  return (await client.query(`SELECT e.*,
    to_char(e.evt_starts_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS starts_at,
    to_char(e.evt_expected_end_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ends_at,
    (SELECT count(*)::integer FROM public.reservations r WHERE r.rsv_evt_id=e.evt_id AND r.rsv_status='confirmed') AS confirmed
    FROM public.events e WHERE e.evt_id=$1`, [id])).rows[0];
}

export async function hasConfirmedEventReservation(client, userId, eventId) {
  return (await client.query(`SELECT EXISTS (SELECT 1 FROM public.reservations
    WHERE rsv_usr_id=$1 AND rsv_evt_id=$2 AND rsv_status='confirmed') AS found`, [userId, eventId])).rows[0].found;
}

export async function eventReservationConditions(client, eventId, userId) {
  return (await client.query(`SELECT e.evt_publication_status='published' AND NOT e.evt_cancelled
      AND e.evt_access_mode<>'informational' AND e.evt_registration_starts_at<=clock_timestamp()
      AND clock_timestamp()<e.evt_registration_ends_at AS open,
    CASE WHEN e.evt_access_mode<>'active_members' THEN true ELSE EXISTS (
      SELECT 1 FROM public.memberships m JOIN public.membership_periods p ON p.mpe_mbr_id=m.mbr_id
      JOIN public.membership_requests q ON q.mrq_id=p.mpe_mrq_id AND q.mrq_usr_id=m.mbr_usr_id
      WHERE m.mbr_usr_id=$2 AND q.mrq_status='confirmed' AND q.mrq_confirmed_at<=clock_timestamp()
        AND p.mpe_start_date <= (clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date
        AND (clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date < p.mpe_end_date) END AS member,
    clock_timestamp() <= e.evt_starts_at - interval '24 hours' AS can_cancel
    FROM public.events e WHERE e.evt_id=$1`, [eventId, userId])).rows[0];
}

export async function insertEventReservation(client, userId, eventId) {
  return (await client.query(`INSERT INTO public.reservations
    (rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
    SELECT $1,evt_id,evt_est_id,clock_timestamp(),'confirmed',evt_credit_cost FROM public.events
    WHERE evt_id=$2 AND evt_publication_status='published' AND NOT evt_cancelled
      AND evt_access_mode<>'informational' AND evt_registration_starts_at<=clock_timestamp() AND clock_timestamp()<evt_registration_ends_at
    RETURNING *`, [userId, eventId])).rows[0];
}

export async function findRideReservationRoots(client, id) {
  return (await client.query("SELECT ord_est_id,ord_rte_id FROM public.organized_rides WHERE ord_id=$1", [id])).rows[0];
}

export async function lockReservationRide(client, id) {
  const locked = await client.query("SELECT ord_id FROM public.organized_rides WHERE ord_id=$1 FOR UPDATE", [id]);
  if (!locked.rowCount) return null;
  return (await client.query(`SELECT o.*,
    to_char(o.ord_starts_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS starts_at,
    to_char(o.ord_expected_end_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ends_at,
    (SELECT count(*)::integer FROM public.reservations r WHERE r.rsv_ord_id=o.ord_id AND r.rsv_status='confirmed') AS confirmed
    FROM public.organized_rides o WHERE o.ord_id=$1`, [id])).rows[0];
}

export async function hasConfirmedRideReservation(client, userId, rideId) {
  return (await client.query(`SELECT EXISTS (SELECT 1 FROM public.reservations
    WHERE rsv_usr_id=$1 AND rsv_ord_id=$2 AND rsv_status='confirmed') AS found`, [userId, rideId])).rows[0].found;
}

export async function rideReservationConditions(client, rideId, userId) {
  return (await client.query(`SELECT o.ord_publication_status='published' AND NOT o.ord_cancelled
      AND o.ord_registration_starts_at<=clock_timestamp() AND clock_timestamp()<o.ord_registration_ends_at AS open,
    EXISTS (SELECT 1 FROM public.memberships m JOIN public.membership_periods p ON p.mpe_mbr_id=m.mbr_id
      JOIN public.membership_requests q ON q.mrq_id=p.mpe_mrq_id AND q.mrq_usr_id=m.mbr_usr_id
      WHERE m.mbr_usr_id=$2 AND q.mrq_status='confirmed' AND q.mrq_confirmed_at<=clock_timestamp()
        AND p.mpe_start_date <= (clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date
        AND (clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date < p.mpe_end_date) AS member,
    clock_timestamp() <= o.ord_starts_at - interval '24 hours' AS can_cancel
    FROM public.organized_rides o WHERE o.ord_id=$1`, [rideId, userId])).rows[0];
}

export async function insertRideReservation(client, userId, rideId) {
  return (await client.query(`INSERT INTO public.reservations
    (rsv_usr_id,rsv_ord_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
    SELECT $1,ord_id,ord_est_id,clock_timestamp(),'confirmed',ord_credit_cost FROM public.organized_rides
    WHERE ord_id=$2 AND ord_publication_status='published' AND NOT ord_cancelled
      AND ord_registration_starts_at<=clock_timestamp() AND clock_timestamp()<ord_registration_ends_at
    RETURNING *`, [userId, rideId])).rows[0];
}

const managedSelection = `${reservationSelection}
  JOIN public.users participant ON participant.usr_id=reservation.rsv_usr_id
  WHERE COALESCE(block.pbl_est_id,event.evt_est_id,ride.ord_est_id)=$1`;

export async function managedResourceExists(establishmentId, type, resourceId) {
  const table = { parking: ["parking_blocks", "pbl_id", "pbl_est_id"], event: ["events", "evt_id", "evt_est_id"], ride: ["organized_rides", "ord_id", "ord_est_id"] }[type];
  return (await pool.query(`SELECT EXISTS(SELECT 1 FROM public.${table[0]} WHERE ${table[1]}=$1 AND ${table[2]}=$2) AS found`, [resourceId, establishmentId])).rows[0].found;
}

export async function managedEstablishmentExists(id) {
  return (await pool.query("SELECT EXISTS(SELECT 1 FROM public.establishments WHERE est_id=$1) AS found", [id])).rows[0].found;
}

const managedColumns = `, participant.usr_id AS participant_id, participant.usr_name AS participant_name,
  participant.usr_last_name AS participant_last_name,
  (reservation.rsv_status='confirmed' AND statement_timestamp()<COALESCE(block.pbl_ends_at,event.evt_expected_end_at,ride.ord_expected_end_at)) AS can_cancel_administratively`;
const managedQuery = managedSelection.replace(" FROM public.reservations reservation", `${managedColumns} FROM public.reservations reservation`);

export async function listManagedReservations(establishmentId, { page, pageSize, resourceType, resourceId }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  const column = { parking: "reservation.rsv_pbl_id", event: "reservation.rsv_evt_id", ride: "reservation.rsv_ord_id" }[resourceType];
  const values = [establishmentId, pageSize + 1, offset];
  if (column) values.push(resourceId);
  return (await pool.query(`${managedQuery}${column ? ` AND ${column}=$4` : ""}
    ORDER BY reservation.rsv_confirmed_at DESC,reservation.rsv_id DESC LIMIT $2 OFFSET $3`, values)).rows;
}

export async function findManagedReservation(establishmentId, reservationId, client = pool) {
  return (await client.query(`${managedQuery} AND reservation.rsv_id=$2`, [establishmentId, reservationId])).rows[0];
}

// Discovery is only a hint; the relationships are checked again after resource and reservation locks.
export async function findCancellationRoots(client, userId, reservationId) {
  return (await client.query(`SELECT r.rsv_usr_id,r.rsv_pbl_id,r.rsv_evt_id,r.rsv_ord_id,
    COALESCE(p.pbl_est_id,e.evt_est_id,o.ord_est_id) AS establishment_id,o.ord_rte_id
    FROM public.reservations r LEFT JOIN public.parking_blocks p ON p.pbl_id=r.rsv_pbl_id
    LEFT JOIN public.events e ON e.evt_id=r.rsv_evt_id LEFT JOIN public.organized_rides o ON o.ord_id=r.rsv_ord_id
    WHERE r.rsv_id=$1 AND ($2::bigint IS NULL OR r.rsv_usr_id=$2)`, [reservationId, userId])).rows[0];
}

export async function lockCancellationReservation(client, userId, reservationId) {
  return (await client.query("SELECT * FROM public.reservations WHERE rsv_id=$1 AND rsv_usr_id=$2 FOR UPDATE", [reservationId, userId])).rows[0];
}

export async function cancelOwnReservation(client, userId, reservationId) {
  return (await client.query(`UPDATE public.reservations r SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),
    rsv_cancellation_origin='user',rsv_usr_cancelled_by_id=$2
    WHERE r.rsv_id=$1 AND r.rsv_usr_id=$2 AND r.rsv_status='confirmed' AND (
      (r.rsv_pbl_id IS NOT NULL AND clock_timestamp() < (SELECT pbl_starts_at FROM public.parking_blocks WHERE pbl_id=r.rsv_pbl_id)) OR
      (r.rsv_evt_id IS NOT NULL AND clock_timestamp() <= (SELECT evt_starts_at - interval '24 hours' FROM public.events WHERE evt_id=r.rsv_evt_id)) OR
      (r.rsv_ord_id IS NOT NULL AND clock_timestamp() <= (SELECT ord_starts_at - interval '24 hours' FROM public.organized_rides WHERE ord_id=r.rsv_ord_id)))
    RETURNING r.rsv_id`, [reservationId, userId])).rowCount === 1;
}

export async function cancelManagedReservation(client, actorId, reservationId, reason) {
  return (await client.query(`UPDATE public.reservations r SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),
    rsv_cancellation_origin='administrative',rsv_usr_cancelled_by_id=$2,rsv_cancellation_reason=$3
    WHERE r.rsv_id=$1 AND r.rsv_status='confirmed' AND clock_timestamp() < COALESCE(
      (SELECT pbl_ends_at FROM public.parking_blocks WHERE pbl_id=r.rsv_pbl_id),
      (SELECT evt_expected_end_at FROM public.events WHERE evt_id=r.rsv_evt_id),
      (SELECT ord_expected_end_at FROM public.organized_rides WHERE ord_id=r.rsv_ord_id)) RETURNING r.rsv_id`, [reservationId, actorId, reason])).rowCount === 1;
}

// Discovery is provisional; callers lock the roots and reread the set before acting.
export async function findAccountDeactivationRoots(client, userId) {
  return (await client.query(`SELECT r.rsv_id,r.rsv_evt_id,r.rsv_ord_id,r.rsv_pbl_id,
    COALESCE(e.evt_est_id,o.ord_est_id,p.pbl_est_id) AS establishment_id,o.ord_rte_id
    FROM public.reservations r LEFT JOIN public.events e ON e.evt_id=r.rsv_evt_id
    LEFT JOIN public.organized_rides o ON o.ord_id=r.rsv_ord_id
    LEFT JOIN public.parking_blocks p ON p.pbl_id=r.rsv_pbl_id
    WHERE r.rsv_usr_id=$1 AND r.rsv_status='confirmed'
      AND COALESCE(e.evt_starts_at,o.ord_starts_at,p.pbl_starts_at)>clock_timestamp()
    ORDER BY r.rsv_id`, [userId])).rows;
}

export async function lockAccountDeactivationResources(client, roots) {
  const ids = key => [...new Set(roots.map(row => row[key]).filter(Boolean))];
  for (const [table, column, key] of [["events", "evt_id", "rsv_evt_id"],
    ["organized_rides", "ord_id", "rsv_ord_id"], ["parking_blocks", "pbl_id", "rsv_pbl_id"]]) {
    await client.query(`SELECT ${column} FROM public.${table} WHERE ${column}=ANY($1::bigint[]) ORDER BY ${column} FOR UPDATE`, [ids(key)]);
  }
  await client.query("SELECT rsv_id FROM public.reservations WHERE rsv_id=ANY($1::bigint[]) ORDER BY rsv_id FOR UPDATE", [ids("rsv_id")]);
}

export async function cancelAccountReservations(client, userId, ids) {
  const { rows: [clock] } = await client.query("SELECT clock_timestamp()::text AS now");
  return (await client.query(`UPDATE public.reservations r SET rsv_status='cancelled',rsv_cancelled_at=$3::timestamptz,
    rsv_cancellation_origin='account_deactivation',rsv_usr_cancelled_by_id=NULL
    WHERE r.rsv_usr_id=$1 AND r.rsv_id=ANY($2::bigint[]) AND r.rsv_status='confirmed' AND $3::timestamptz < COALESCE(
      (SELECT evt_starts_at FROM public.events WHERE evt_id=r.rsv_evt_id),
      (SELECT ord_starts_at FROM public.organized_rides WHERE ord_id=r.rsv_ord_id),
      (SELECT pbl_starts_at FROM public.parking_blocks WHERE pbl_id=r.rsv_pbl_id)) RETURNING rsv_id`, [userId, ids, clock.now])).rows;
}
