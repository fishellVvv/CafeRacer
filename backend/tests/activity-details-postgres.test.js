import { randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { startPublicApi } from "./support/public-api.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-189 public details with isolated PostgreSQL", () => {
  let db, api, venue, route, file, confirmedEvent, confirmedRide;
  const marker = "activity-detail-" + randomUUID(), users = [], reservations = [];
  const eventIds = ["9007199254740993", "2", "3", "4"], rideIds = ["9007199254740994", "2", "3"];
  const pointIds = ["9007199254740996", "9007199254740997"];
  const starts = "2024-01-01T10:00:00.000Z", ends = "2024-01-01T12:00:00.000Z";
  const registrationStart = "2023-12-01T10:00:00.000Z", registrationEnd = "2023-12-31T10:00:00.000Z";

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    venue = (await db.owner.query(`INSERT INTO public.establishments
      (est_id,est_trade_name,est_address,est_active,est_latitude,est_longitude)
      OVERRIDING SYSTEM VALUE VALUES ('9007199254740995',$1,'Fixture',false,40,-3) RETURNING est_id`, [marker])).rows[0].est_id;
    file = (await db.owner.query(`INSERT INTO public.files
      (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
      VALUES ('gpx',$1,'private.gpx','application/gpx+xml',42) RETURNING fil_id`, [marker])).rows[0].fil_id;
    route = (await db.owner.query(`INSERT INTO public.routes
      (rte_id,rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_short_description,
       rte_full_description,rte_geographic_area,rte_approximate_distance,rte_estimated_duration,rte_offroad_percentage,
       rte_est_origin_id,rte_est_responsible_id,rte_fil_gpx_id)
      OVERRIDING SYSTEM VALUE VALUES ('9007199254740998','Ruta privada','medium','circular','unpublished',
       'Breve','Completa','Madrid',123.45,90,12.5,$1,$1,$2) RETURNING rte_id`, [venue, file])).rows[0].rte_id;
    for (const [id, order, role, name, latitude, longitude, establishment] of [
      [pointIds[0], 30, "arrival", null, -90, 180, null],
      [pointIds[1], 10, "departure", "Salida", 40.416775, -3.703790, venue],
    ]) {
      await db.owner.query(`INSERT INTO public.route_points
        (rpt_id,rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_name,rpt_latitude,rpt_longitude,rpt_est_id)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, route, order, role, name, latitude, longitude, establishment]);
    }
    for (const [id, status, mode, cancelled] of [
      [eventIds[0], "published", "registered_users", true], [eventIds[1], "published", "informational", false],
      [eventIds[2], "unpublished", "informational", false], [eventIds[3], "withdrawn", "informational", false],
    ]) {
      const reservable = mode !== "informational";
      await db.owner.query(`INSERT INTO public.events
        (evt_id,evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,
         evt_access_mode,evt_publication_status,evt_cancelled,evt_capacity,evt_credit_cost,
         evt_registration_starts_at,evt_registration_ends_at) OVERRIDING SYSTEM VALUE
        VALUES ($1,$2,'Evento prueba','Descripción evento',$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id, venue, starts, ends, mode, status, cancelled, reservable ? 3 : null, reservable ? 8 : null,
        reservable ? registrationStart : null, reservable ? registrationEnd : null]);
    }
    for (const [id, status, cancelled] of [[rideIds[0], "published", true], [rideIds[1], "unpublished", false], [rideIds[2], "withdrawn", false]]) {
      await db.owner.query(`INSERT INTO public.organized_rides
        (ord_id,ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,
         ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,
         ord_publication_status,ord_cancelled,ord_description,ord_participation_conditions)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,'Salida prueba','Punto de encuentro',$4,$5,2,6,$6,$7,$8,$9,NULL,NULL)`,
      [id, venue, route, starts, ends, registrationStart, registrationEnd, status, cancelled]);
    }
    for (const suffix of ["one", "two"]) {
      users.push((await db.owner.query(`INSERT INTO public.users
        (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ('Usuario','Privado','123',$1,'private-password-hash') RETURNING usr_id`, [marker + suffix + "@example.test"])).rows[0].usr_id);
    }
    async function reserve(user, resource, id, status) {
      const { rows: [row] } = await db.owner.query(`INSERT INTO public.reservations
        (rsv_usr_id,${resource},rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin)
        VALUES ($1,$2,$3,'2023-12-15T00:00:00Z',$4,0,
          CASE WHEN $4='cancelled' THEN '2023-12-16T00:00:00Z'::timestamptz END,
          CASE WHEN $4='cancelled' THEN 'resource_cancellation' END) RETURNING rsv_id`,
      [user, id, venue, status]);
      reservations.push(row.rsv_id); return row.rsv_id;
    }
    confirmedEvent = await reserve(users[0], "rsv_evt_id", eventIds[0], "confirmed");
    await reserve(users[1], "rsv_evt_id", eventIds[0], "cancelled");
    confirmedRide = await reserve(users[0], "rsv_ord_id", rideIds[0], "confirmed");
    await reserve(users[1], "rsv_ord_id", rideIds[0], "cancelled");
    api = await startPublicApi(db.config.app);
  }, 20000);

  afterAll(async () => {
    try {
      await api?.close();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_id=ANY($1::bigint[])", [reservations]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [rideIds]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.route_points WHERE rpt_id=ANY($1::bigint[])", [pointIds]);
        if (route) await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [route]);
        if (file) await db.owner.query("DELETE FROM public.files WHERE fil_id=$1", [file]);
        if (venue) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [venue]);
        await db.verifyRestored();
      }
    } finally { await db?.close(); }
  });

  const common = (type, id, title, cancelled) => ({ type, id, title, establishmentId: venue,
    establishmentName: marker, startsAt: starts, expectedEndAt: ends, cancelled });
  async function get(path, status = 200) {
    const response = await request(api.server).get("/api/v1" + path).expect(status);
    expect(response.headers["content-type"]).toMatch(status === 200 ? /^application\/json/u : /^application\/problem\+json/u);
    return response.body;
  }

  it("returns an exact historical cancelled reservable event and counts only confirmed reservations", async () => {
    expect(await get(`/events/${eventIds[0]}`)).toEqual({
      ...common("event", eventIds[0], "Evento prueba", true), description: "Descripción evento",
      accessMode: "registered_users", capacity: 3, creditCost: 8,
      registrationStartsAt: registrationStart, registrationEndsAt: registrationEnd, availablePlaces: 2,
    });
  });

  it("returns all nullable fields for an informational event", async () => {
    expect(await get("/events/2")).toEqual({
      ...common("event", "2", "Evento prueba", false), description: "Descripción evento",
      accessMode: "informational", capacity: null, creditCost: null,
      registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null,
    });
  });

  it("includes an exact private route and ordered points only in the published historical ride", async () => {
    const body = await get(`/organized-rides/${rideIds[0]}`);
    expect(body).toEqual({
      ...common("ride", rideIds[0], "Salida prueba", true), description: null, participationConditions: null,
      meetingPoint: "Punto de encuentro", capacity: 2, creditCost: 6,
      registrationStartsAt: registrationStart, registrationEndsAt: registrationEnd, availablePlaces: 1,
      route: { id: route, name: "Ruta privada", shortDescription: "Breve", geographicArea: "Madrid",
        approximateDistanceKm: 123.45, estimatedDurationMinutes: 90, difficulty: "medium", routeType: "circular",
        offroadPercentage: 12.5, hasGpx: true, fullDescription: "Completa", points: [
          { id: pointIds[1], sortOrder: 10, role: "departure", name: "Salida", latitude: 40.416775, longitude: -3.70379, establishmentId: venue },
          { id: pointIds[0], sortOrder: 30, role: "arrival", name: null, latitude: -90, longitude: 180, establishmentId: null },
        ] },
    });
    expect(JSON.stringify(body)).not.toMatch(/private\.gpx|private-password|@example\.test|publicationStatus|responsible|rsv_/u);
    await get(`/routes/${route}`, 404);
  });

  it("recalculates availability after confirmed reservations change", async () => {
    try {
      await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at='2023-12-16T00:00:00Z',rsv_cancellation_origin='resource_cancellation' WHERE rsv_id=ANY($1::bigint[])", [[confirmedEvent, confirmedRide]]);
      expect((await get(`/events/${eventIds[0]}`)).availablePlaces).toBe(3);
      expect((await get(`/organized-rides/${rideIds[0]}`)).availablePlaces).toBe(2);
    } finally {
      await db.owner.query("UPDATE public.reservations SET rsv_status='confirmed',rsv_cancelled_at=NULL,rsv_cancellation_origin=NULL WHERE rsv_id=ANY($1::bigint[])", [[confirmedEvent, confirmedRide]]);
    }
  });

  it("returns indistinguishable 404 responses for nonexistent, unpublished and withdrawn resources", async () => {
    for (const [path, ids] of [["events", eventIds.slice(2)], ["organized-rides", rideIds.slice(1)]]) {
      const bodies = [];
      for (const id of [...ids, "9223372036854775807"]) bodies.push(await get(`/${path}/${id}`, 404));
      expect(bodies[0]).toEqual(bodies[1]); expect(bodies[1]).toEqual(bodies[2]);
    }
  });

  it("rejects invalid identifiers and unsupported query parameters before SQL", async () => {
    const query = vi.spyOn(api.pool, "query");
    try {
      for (const path of ["/events", "/organized-rides"]) {
        for (const id of ["0", "01", "-1", "1.0", "9223372036854775808", "%FF"]) {
          const body = await get(`${path}/${id}`, 400);
          expect(body.errors[0]).toMatchObject({ source: "path", field: "id" });
        }
        for (const suffix of ["?type=all", "?page=1", "?__proto__=x"]) {
          const body = await get(`${path}/2${suffix}`, 400);
          expect(body.errors[0]).toMatchObject({ source: "query", code: "unknown_field" });
        }
      }
      expect(query).not.toHaveBeenCalled();
    } finally { query.mockRestore(); }
  });
});
