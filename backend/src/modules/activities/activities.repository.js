import { pool } from "../../db/pool.js";
import { routeSummaryFields } from "../routes/routes.repository.js";

export async function listUpcomingActivities(type) {
  const { rows } = await pool.query(`
    SELECT * FROM (
      SELECT 'event'::text AS type, e.evt_id AS id, e.evt_title AS title,
        e.evt_est_id AS establishment_id, s.est_trade_name AS establishment_name,
        e.evt_starts_at AS starts_at, e.evt_expected_end_at AS expected_end_at, e.evt_cancelled AS cancelled,
        e.evt_description AS description, NULL::text AS meeting_point
      FROM public.events AS e
      JOIN public.establishments AS s ON s.est_id = e.evt_est_id
      WHERE e.evt_publication_status = 'published' AND e.evt_expected_end_at > statement_timestamp()
        AND $1 IN ('all', 'events')
      UNION ALL
      SELECT 'ride'::text AS type, r.ord_id AS id, r.ord_title AS title,
        r.ord_est_id AS establishment_id, s.est_trade_name AS establishment_name,
        r.ord_starts_at AS starts_at, r.ord_expected_end_at AS expected_end_at, r.ord_cancelled AS cancelled,
        r.ord_description AS description, r.ord_meeting_point AS meeting_point
      FROM public.organized_rides AS r
      JOIN public.establishments AS s ON s.est_id = r.ord_est_id
      WHERE r.ord_publication_status = 'published' AND r.ord_expected_end_at > statement_timestamp()
        AND $1 IN ('all', 'rides')
    ) AS activities
    ORDER BY starts_at ASC, type ASC, id ASC
  `, [type]);
  return rows;
}

export async function findPublishedEvent(id) {
  const { rows } = await pool.query(`
    SELECT 'event'::text AS type, e.evt_id AS id, e.evt_title AS title,
      e.evt_est_id AS establishment_id, s.est_trade_name AS establishment_name,
      e.evt_starts_at AS starts_at, e.evt_expected_end_at AS expected_end_at, e.evt_cancelled AS cancelled,
      e.evt_description AS description, e.evt_access_mode AS access_mode, e.evt_capacity AS capacity,
      e.evt_credit_cost AS credit_cost, e.evt_registration_starts_at AS registration_starts_at,
      e.evt_registration_ends_at AS registration_ends_at,
      CASE WHEN e.evt_capacity IS NULL THEN NULL ELSE e.evt_capacity -
        (SELECT count(*)::integer FROM public.reservations WHERE rsv_evt_id=e.evt_id AND rsv_status='confirmed')
      END AS available_places
    FROM public.events AS e JOIN public.establishments AS s ON s.est_id=e.evt_est_id
    WHERE e.evt_id=$1 AND e.evt_publication_status='published'
  `, [id]);
  return rows[0];
}

export async function findPublishedRide(id) {
  const { rows } = await pool.query(`
    SELECT 'ride'::text AS type, o.ord_id AS id, o.ord_title AS title,
      o.ord_est_id AS establishment_id, s.est_trade_name AS establishment_name,
      o.ord_starts_at AS starts_at, o.ord_expected_end_at AS expected_end_at, o.ord_cancelled AS cancelled,
      o.ord_description AS description, o.ord_participation_conditions AS participation_conditions,
      o.ord_meeting_point AS meeting_point, o.ord_capacity AS capacity, o.ord_credit_cost AS credit_cost,
      o.ord_registration_starts_at AS registration_starts_at, o.ord_registration_ends_at AS registration_ends_at,
      o.ord_capacity - (SELECT count(*)::integer FROM public.reservations
        WHERE rsv_ord_id=o.ord_id AND rsv_status='confirmed') AS available_places,
      ${routeSummaryFields}, rte_full_description
    FROM public.organized_rides AS o
    JOIN public.establishments AS s ON s.est_id=o.ord_est_id
    JOIN public.routes AS r ON r.rte_id=o.ord_rte_id
    WHERE o.ord_id=$1 AND o.ord_publication_status='published'
  `, [id]);
  return rows[0];
}

const managedEventFields = `SELECT 'event'::text AS type, e.evt_id AS id, e.evt_title AS title,
  e.evt_est_id AS establishment_id, s.est_trade_name AS establishment_name, e.evt_starts_at AS starts_at,
  e.evt_expected_end_at AS expected_end_at, e.evt_cancelled AS cancelled, e.evt_publication_status AS publication_status,
  e.evt_description AS description, e.evt_access_mode AS access_mode, e.evt_capacity AS capacity,
  jsonb_build_object('startsAt',e.evt_starts_at,'expectedEndAt',e.evt_expected_end_at,
    'registrationStartsAt',e.evt_registration_starts_at,'registrationEndsAt',e.evt_registration_ends_at) AS audit_dates,
  e.evt_credit_cost AS credit_cost, e.evt_registration_starts_at AS registration_starts_at,
  e.evt_registration_ends_at AS registration_ends_at, CASE WHEN e.evt_capacity IS NULL THEN NULL ELSE e.evt_capacity -
    (SELECT count(*)::integer FROM public.reservations WHERE rsv_evt_id=e.evt_id AND rsv_status='confirmed') END AS available_places
  FROM public.events e JOIN public.establishments s ON s.est_id=e.evt_est_id`;

function managedListQuery(alias, prefix, query) {
  const conditions = [`${alias}.${prefix}_est_id=$1`], values = [query.establishmentId];
  const add = (clause, value) => { values.push(value); conditions.push(clause.replace("?", `$${values.length}`)); };
  if (query.name) add(`position(lower(?) in lower(${alias}.${prefix}_title)) > 0`, query.name);
  if (query.status === "cancelled") conditions.push(`${alias}.${prefix}_cancelled=true`);
  else if (query.status) add(`${alias}.${prefix}_publication_status=?`, query.status);
  if (query.period) conditions.push(`${alias}.${prefix}_starts_at ${query.period === "upcoming" ? ">=" : "<"} CURRENT_TIMESTAMP`);
  values.push(query.pageSize + 1, (BigInt(query.page - 1) * BigInt(query.pageSize)).toString());
  return { sql: `WHERE ${conditions.join(" AND ")} ORDER BY ${alias}.${prefix}_starts_at DESC, ${alias}.${prefix}_id ASC LIMIT $${values.length - 1} OFFSET $${values.length}`, values };
}
export async function listManagedEvents(establishmentId, query) {
  const { sql, values } = managedListQuery("e", "evt", { ...query, establishmentId });
  return (await pool.query(`${managedEventFields} ${sql}`, values)).rows;
}
export async function findManagedEvent(establishmentId, eventId, client = pool) {
  return (await client.query(`${managedEventFields} WHERE e.evt_est_id=$1 AND e.evt_id=$2`, [establishmentId, eventId])).rows[0];
}
export async function lockEvent(client, id) {
  return (await client.query("SELECT evt_id, evt_est_id FROM public.events WHERE evt_id=$1 FOR UPDATE", [id])).rows[0];
}
export async function countConfirmedEvents(client, id) {
  return Number((await client.query("SELECT count(*) FROM public.reservations WHERE rsv_evt_id=$1 AND rsv_status='confirmed'", [id])).rows[0].count);
}
const values = data => [data.establishmentId, data.title, data.description, data.startsAt, data.expectedEndAt,
  data.accessMode, data.capacity, data.creditCost, data.registrationStartsAt, data.registrationEndsAt];
export async function insertEvent(client, data) {
  return (await client.query(`INSERT INTO public.events (evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,
    evt_access_mode,evt_capacity,evt_credit_cost,evt_registration_starts_at,evt_registration_ends_at,evt_publication_status,evt_cancelled)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'unpublished',false) RETURNING evt_id`, values(data))).rows[0].evt_id;
}
export async function updateEvent(client, id, data) {
  await client.query(`UPDATE public.events SET evt_est_id=$1,evt_title=$2,evt_description=$3,evt_starts_at=$4,evt_expected_end_at=$5,
    evt_access_mode=$6,evt_capacity=$7,evt_credit_cost=$8,evt_registration_starts_at=$9,evt_registration_ends_at=$10 WHERE evt_id=$11`,
  [...values(data), id]);
}

export async function listManagedRides(establishmentId, query) {
  const { sql, values } = managedListQuery("o", "ord", { ...query, establishmentId });
  const { rows } = await pool.query(`SELECT 'ride'::text AS type, o.ord_id AS id, o.ord_title AS title,
    o.ord_est_id AS establishment_id, s.est_trade_name AS establishment_name,
    o.ord_starts_at AS starts_at, o.ord_expected_end_at AS expected_end_at,
    o.ord_cancelled AS cancelled, o.ord_publication_status AS publication_status
    FROM public.organized_rides o JOIN public.establishments s ON s.est_id=o.ord_est_id
    ${sql}`, values);
  return rows;
}

export async function findManagedRide(establishmentId, rideId, client = pool) {
  const { rows } = await client.query(`SELECT 'ride'::text AS type, o.ord_id AS id, o.ord_title AS title,
    o.ord_est_id AS establishment_id, s.est_trade_name AS establishment_name,
    o.ord_starts_at AS starts_at, o.ord_expected_end_at AS expected_end_at,
    o.ord_cancelled AS cancelled, o.ord_publication_status AS publication_status,
    o.ord_description AS description, o.ord_participation_conditions AS participation_conditions,
    o.ord_meeting_point AS meeting_point, o.ord_capacity AS capacity, o.ord_credit_cost AS credit_cost,
    jsonb_build_object('startsAt',o.ord_starts_at,'expectedEndAt',o.ord_expected_end_at,
      'registrationStartsAt',o.ord_registration_starts_at,'registrationEndsAt',o.ord_registration_ends_at) AS audit_dates,
    o.ord_registration_starts_at AS registration_starts_at, o.ord_registration_ends_at AS registration_ends_at,
    o.ord_capacity - (SELECT count(*)::integer FROM public.reservations
      WHERE rsv_ord_id=o.ord_id AND rsv_status='confirmed') AS available_places,
    ${routeSummaryFields}, rte_full_description
    FROM public.organized_rides o JOIN public.establishments s ON s.est_id=o.ord_est_id
    JOIN public.routes r ON r.rte_id=o.ord_rte_id WHERE o.ord_est_id=$1 AND o.ord_id=$2`,
  [establishmentId, rideId]);
  return rows[0];
}

export async function insertRide(client, establishmentId, data) {
  const { rows } = await client.query(`INSERT INTO public.organized_rides
    (ord_est_id,ord_rte_id,ord_title,ord_description,ord_participation_conditions,ord_meeting_point,
     ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,
     ord_registration_ends_at,ord_publication_status,ord_cancelled)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'unpublished',false) RETURNING ord_id`,
  [establishmentId, data.routeId, data.title, data.description ?? null, data.participationConditions ?? null,
    data.meetingPoint, data.startsAt, data.expectedEndAt, data.capacity, data.creditCost,
    data.registrationStartsAt, data.registrationEndsAt]);
  return rows[0].ord_id;
}

export async function findRideRoots(client, establishmentId, rideId) {
  const { rows } = await client.query("SELECT ord_rte_id FROM public.organized_rides WHERE ord_est_id=$1 AND ord_id=$2", [establishmentId, rideId]);
  return rows[0];
}

export async function lockRide(client, rideId) {
  const { rows } = await client.query("SELECT ord_est_id, ord_rte_id FROM public.organized_rides WHERE ord_id=$1 FOR UPDATE", [rideId]);
  return rows[0];
}

export async function countConfirmedRides(client, rideId) {
  const { rows } = await client.query("SELECT count(*)::integer AS count FROM public.reservations WHERE rsv_ord_id=$1 AND rsv_status='confirmed'", [rideId]);
  return rows[0].count;
}

export async function updateRide(client, id, data) {
  await client.query(`UPDATE public.organized_rides SET ord_est_id=$2, ord_rte_id=$3, ord_title=$4,
    ord_description=$5, ord_participation_conditions=$6, ord_meeting_point=$7,
    ord_starts_at=$8, ord_expected_end_at=$9, ord_capacity=$10, ord_credit_cost=$11,
    ord_registration_starts_at=$12, ord_registration_ends_at=$13 WHERE ord_id=$1`,
  [id, data.establishmentId, data.routeId, data.title, data.description, data.participationConditions,
    data.meetingPoint, data.startsAt, data.expectedEndAt, data.capacity, data.creditCost,
    data.registrationStartsAt, data.registrationEndsAt]);
}

export async function setActivityPublication(client, type, id, status) {
  if (type === "event") await client.query("UPDATE public.events SET evt_publication_status=$2 WHERE evt_id=$1", [id, status]);
  else await client.query("UPDATE public.organized_rides SET ord_publication_status=$2 WHERE ord_id=$1", [id, status]);
}

export async function hasFutureConfirmedActivity(client, type, id) {
  const sql = type === "event"
    ? `SELECT EXISTS (SELECT 1 FROM public.events e JOIN public.reservations r ON r.rsv_evt_id=e.evt_id
         WHERE e.evt_id=$1 AND e.evt_expected_end_at > clock_timestamp() AND r.rsv_status='confirmed') AS blocked`
    : `SELECT EXISTS (SELECT 1 FROM public.organized_rides o JOIN public.reservations r ON r.rsv_ord_id=o.ord_id
         WHERE o.ord_id=$1 AND o.ord_expected_end_at > clock_timestamp() AND r.rsv_status='confirmed') AS blocked`;
  return (await client.query(sql, [id])).rows[0].blocked;
}

export async function listConfirmedEventReservations(client, eventId, lock = false) {
  const { rows } = await client.query(`SELECT rsv_id, rsv_usr_id FROM public.reservations
    WHERE rsv_evt_id=$1 AND rsv_status='confirmed' ORDER BY rsv_id ASC${lock ? " FOR UPDATE" : ""}`, [eventId]);
  return rows;
}

export async function lockReservationAccounts(client, userIds) {
  const { rows } = await client.query(`SELECT cac_id, cac_usr_id FROM public.credit_accounts
    WHERE cac_usr_id=ANY($1::bigint[]) ORDER BY cac_id ASC FOR NO KEY UPDATE`, [userIds]);
  return rows;
}

export async function cancelEventIfOpen(client, establishmentId, eventId) {
  const { rows } = await client.query(`UPDATE public.events SET evt_cancelled=true
    WHERE evt_id=$1 AND evt_est_id=$2 AND NOT evt_cancelled AND evt_expected_end_at>clock_timestamp() RETURNING evt_id`,
  [eventId, establishmentId]);
  return rows.length === 1;
}

export async function cancelEventReservations(client, eventId) {
  const { rows } = await client.query(`UPDATE public.reservations SET rsv_status='cancelled',
    rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation',rsv_usr_cancelled_by_id=NULL
    WHERE rsv_evt_id=$1 AND rsv_status='confirmed' RETURNING rsv_id`, [eventId]);
  return rows;
}

export async function eventBeforeEnd(client, eventId) {
  const { rows } = await client.query("SELECT evt_expected_end_at>clock_timestamp() AS open FROM public.events WHERE evt_id=$1", [eventId]);
  return rows[0]?.open === true;
}

export async function listConfirmedRideReservations(client, rideId, lock = false) {
  const { rows } = await client.query(`SELECT rsv_id, rsv_usr_id FROM public.reservations
    WHERE rsv_ord_id=$1 AND rsv_status='confirmed' ORDER BY rsv_id ASC${lock ? " FOR UPDATE" : ""}`, [rideId]);
  return rows;
}

export async function cancelRideIfOpen(client, establishmentId, rideId) {
  const { rows } = await client.query(`UPDATE public.organized_rides SET ord_cancelled=true
    WHERE ord_id=$1 AND ord_est_id=$2 AND NOT ord_cancelled AND ord_expected_end_at>clock_timestamp() RETURNING ord_id`,
  [rideId, establishmentId]);
  return rows.length === 1;
}

export async function cancelRideReservations(client, rideId) {
  const { rows } = await client.query(`UPDATE public.reservations SET rsv_status='cancelled',
    rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation',rsv_usr_cancelled_by_id=NULL
    WHERE rsv_ord_id=$1 AND rsv_status='confirmed' RETURNING rsv_id`, [rideId]);
  return rows;
}

export async function rideBeforeEnd(client, rideId) {
  const { rows } = await client.query("SELECT ord_expected_end_at>clock_timestamp() AS open FROM public.organized_rides WHERE ord_id=$1", [rideId]);
  return rows[0]?.open === true;
}
