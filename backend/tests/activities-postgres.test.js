import { randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { startPublicApi } from "./support/public-api.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-187–188 with isolated PostgreSQL", () => {
  let db, api, venueId, routeId, times;
  const marker = "activities-" + randomUUID();
  const eventIds = ["1", "2", "10", "9007199254740993", "11", "12", "13"];
  const rideIds = ["2", "10", "9007199254740993", "11", "12", "13"];

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    venueId = (await db.owner.query(`INSERT INTO public.establishments
      (est_id,est_trade_name,est_address,est_active,est_latitude,est_longitude)
      OVERRIDING SYSTEM VALUE VALUES ('9007199254740995',$1,'Fixture',false,40,-3) RETURNING est_id`, [marker])).rows[0].est_id;
    routeId = (await db.owner.query(`INSERT INTO public.routes
      (rte_name,rte_difficulty,rte_route_type,rte_publication_status)
      VALUES ($1,'easy','linear','unpublished') RETURNING rte_id`, [marker])).rows[0].rte_id;
    times = (await db.owner.query(`SELECT date_trunc('second',statement_timestamp()) - interval '1 hour' AS ongoing_start,
      date_trunc('second',statement_timestamp()) + interval '1 hour' AS ongoing_end,
      date_trunc('second',statement_timestamp()) + interval '1 day' AS future_start,
      date_trunc('second',statement_timestamp()) + interval '2 days' AS future_end,
      statement_timestamp() - interval '1 millisecond' AS just_ended`)).rows[0];
    for (const [id, status, cancelled] of [
      ["1", "published", false], ["2", "published", false], ["10", "published", true],
      ["9007199254740993", "published", false], ["11", "unpublished", false],
      ["12", "withdrawn", false], ["13", "published", false],
    ]) {
      const start = id === "1" || id === "13" ? times.ongoing_start : times.future_start;
      const end = id === "1" ? times.ongoing_end : id === "13" ? times.just_ended : times.future_end;
      await db.owner.query(`INSERT INTO public.events
        (evt_id,evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,
         evt_access_mode,evt_publication_status,evt_cancelled) OVERRIDING SYSTEM VALUE
        VALUES ($1,$2,$3,$4,$5,$6,'informational',$7,$8)`,
      [id, venueId, "Evento " + id, "Descripción del evento " + id, start, end, status, cancelled]);
    }
    for (const [id, status, cancelled] of [
      ["2", "published", false], ["10", "published", true], ["9007199254740993", "published", false],
      ["11", "unpublished", false], ["12", "withdrawn", false], ["13", "published", false],
    ]) {
      const start = id === "13" ? times.ongoing_start : times.future_start;
      const end = id === "13" ? times.just_ended : times.future_end;
      await db.owner.query(`INSERT INTO public.organized_rides
        (ord_id,ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,
         ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,
         ord_publication_status,ord_cancelled,ord_description)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,$6,$7,4,8,
          $6::timestamptz - interval '2 days',$6::timestamptz - interval '1 day',$8,$9,$10)`,
      [id, venueId, routeId, "Salida " + id, "Punto de encuentro " + id, start, end, status, cancelled,
        id === "2" ? null : "Descripción de la salida " + id]);
    }
    api = await startPublicApi(db.config.app);
  }, 20000);

  afterAll(async () => {
    try {
      await api?.close();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [rideIds]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [eventIds]);
        if (routeId) await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [routeId]);
        if (venueId) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [venueId]);
        await db.verifyRestored();
      }
    } finally { await db?.close(); }
  });

  async function get(query = "", status = 200) {
    const response = await request(api.server).get("/api/v1/activities" + query).expect(status);
    expect(response.headers["content-type"]).toMatch(status === 200 ? /^application\/json/u : /^application\/problem\+json/u);
    return response.body;
  }

  it("returns the exact public representation, ordered by start, type and numeric BIGINT", async () => {
    const { items } = await get();
    expect(items.map(({ type, id }) => [type, id])).toEqual([
      ["event", "1"], ["event", "2"], ["event", "10"], ["event", "9007199254740993"],
      ["ride", "2"], ["ride", "10"], ["ride", "9007199254740993"],
    ]);
    for (const item of items) {
      expect(item).toEqual({
        type: item.type, id: item.id, title: (item.type === "event" ? "Evento " : "Salida ") + item.id,
        establishmentId: venueId, establishmentName: marker,
        startsAt: (item.id === "1" ? times.ongoing_start : times.future_start).toISOString(),
        expectedEndAt: (item.id === "1" ? times.ongoing_end : times.future_end).toISOString(),
        cancelled: item.id === "10",
        description: item.type === "event" ? "Descripción del evento " + item.id
          : item.id === "2" ? null : "Descripción de la salida " + item.id,
        meetingPoint: item.type === "event" ? null : "Punto de encuentro " + item.id,
      });
    }
  });

  it("filters events or rides and treats omitted type as all", async () => {
    const all = await get();
    expect(await get("?type=all")).toEqual(all);
    expect((await get("?type=events")).items).toEqual(all.items.filter(item => item.type === "event"));
    expect((await get("?type=rides")).items).toEqual(all.items.filter(item => item.type === "ride"));
  });

  it("includes ongoing and cancelled published activities but excludes ended, unpublished and withdrawn", async () => {
    const { items } = await get();
    expect(items.find(item => item.id === "1")).toMatchObject({ type: "event", cancelled: false });
    expect(items.filter(item => item.cancelled).map(item => item.type)).toEqual(["event", "ride"]);
    expect(items.some(item => ["11", "12", "13"].includes(item.id))).toBe(false);
    expect(new Date(times.just_ended).getTime()).toBeLessThan(Date.now());
  });

  it("rejects invalid, unknown and repeated parameters before SQL", async () => {
    const query = vi.spyOn(api.pool, "query");
    try {
      for (const suffix of ["?type=", "?type=event", "?type=ALL", "?type=all&type=all", "?type=events&type=rides",
        "?page=1", "?filter[type]=events", "?__proto__=x", "?type=all&extra=1"]) {
        const body = await get(suffix, 400);
        expect(body).toMatchObject({ type: "about:blank", status: 400 });
        expect(body.errors.every(error => error.source === "query" && ["unknown_field", "invalid_value"].includes(error.code))).toBe(true);
      }
      expect(query).not.toHaveBeenCalled();
    } finally { query.mockRestore(); }
  });

  it("returns empty collections when no activities match each filter", async () => {
    try {
      await db.owner.query("UPDATE public.events SET evt_publication_status='withdrawn' WHERE evt_id=ANY($1::bigint[])", [eventIds]);
      expect(await get("?type=events")).toEqual({ items: [] });
      expect((await get("?type=rides")).items).toHaveLength(3);
      await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='withdrawn' WHERE ord_id=ANY($1::bigint[])", [rideIds]);
      expect(await get()).toEqual({ items: [] });
      expect(await get("?type=rides")).toEqual({ items: [] });
    } finally {
      await db.owner.query("UPDATE public.events SET evt_publication_status='published' WHERE evt_id=ANY($1::bigint[])", [eventIds.slice(0, 4)]);
      await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='published' WHERE ord_id=ANY($1::bigint[])", [rideIds.slice(0, 3)]);
    }
  });
});
