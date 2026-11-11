import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { insertUser } from "../src/modules/users/users.repository.js";
import { insertUserCreditAccount } from "../src/modules/credits/credits.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R10F03T01 / CU-14 / API-229–231 / own parking reservations HTTP with real PostgreSQL", () => {
  let db, restore, pool, store, app;
  const users = new Map(), sessions = new Set(), venues = [], blocks = [], events = [];
  const marker = "own-reservations-" + randomUUID(), origin = "http://localhost:5173", password = "contraseña ficticia consultas 🔑";
  const endpoint = "/api/v1/me/reservations", email = label => `${marker}-${label}@example.test`;
  const startsAt = "2030-06-01T08:00:00.000001Z", endsAt = "2030-06-01T09:00:00.000002Z";
  const business = () => db.snapshot(["reservations", "credit_accounts", "credit_movements", "operation_records"]);
  const fields = ["id", "resourceType", "resourceId", "establishmentId", "resourceTitle", "startsAt", "endsAt", "status",
    "creditsSpent", "confirmedAt", "cancelledAt", "cancellationOrigin", "canCancel"];

  async function login(label = "alice") {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  function problem(response) {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status: response.status, title: expect.any(String), detail: expect.any(String) });
    expect(JSON.stringify(response.body)).not.toMatch(/SELECT |rsv_|password|stack|private fixture reason/iu);
    return response.body;
  }
  // Persisted history fixtures only: these inserts do not implement cancellation.
  async function history({ label = "alice", block = blocks[0], status = "cancelled", at = "2026-01-01T00:00:00Z", id = null, credits = 0 } = {}) {
    return (await db.owner.query(`INSERT INTO public.reservations
      (rsv_id,rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,
        rsv_cancelled_at,rsv_cancellation_origin,rsv_cancellation_reason) OVERRIDING SYSTEM VALUE
      VALUES (COALESCE($1::bigint,nextval(pg_get_serial_sequence('public.reservations','rsv_id'))),$2,$3,$4,$5,$6,$7,
        CASE WHEN $6='cancelled' THEN '2026-02-01T00:00:00Z'::timestamptz END,
        CASE WHEN $6='cancelled' THEN 'resource_cancellation' END,
        CASE WHEN $6='cancelled' THEN 'private fixture reason' END) RETURNING rsv_id`,
    [id, users.get(label), block, venues[0], at, status, credits])).rows[0].rsv_id;
  }
  async function eventHistory({ label = "alice", event = events[0], status = "confirmed", at = "2026-01-01T00:00:00Z", id = null, credits = 0 } = {}) {
    return (await db.owner.query(`INSERT INTO public.reservations
      (rsv_id,rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin)
      OVERRIDING SYSTEM VALUE VALUES (COALESCE($1::bigint,nextval(pg_get_serial_sequence('public.reservations','rsv_id'))),$2,$3,$4,$5,$6,$7,
        CASE WHEN $6='cancelled' THEN '2026-02-01T00:00:00Z'::timestamptz END, CASE WHEN $6='cancelled' THEN 'resource_cancellation' END) RETURNING rsv_id`,
    [id, users.get(label), event, venues[0], at, status, credits])).rows[0].rsv_id;
  }
  async function clearBusiness() {
    await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id IN (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]))", [[...users.values()]]);
    await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[])", [[...users.values()]]);
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (let index = 0; index < 2; index++) venues.push((await db.owner.query(`INSERT INTO public.establishments
      (est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,40,-3) RETURNING est_id`, [marker])).rows[0].est_id);
    const hash = await hashPassword(password);
    for (const label of ["alice", "admin"]) {
      const id = await insertUser(db.owner, { name: label, lastName: "Consulta", phone: "+34 000", email: email(label) }, hash);
      users.set(label, id); await insertUserCreditAccount(db.owner, id);
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    for (const [start, end] of [[startsAt, endsAt], ["2020-01-01T08:00:00Z", "2020-01-01T09:00:00Z"], ["2030-06-02T08:00:00Z", "2030-06-02T09:00:00Z"]]) {
      blocks.push((await db.owner.query(`INSERT INTO public.parking_blocks
        (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
        VALUES ($1,$2,$3,2,70,false) RETURNING pbl_id`, [venues[0], start, end])).rows[0].pbl_id);
    }
    for (let index = 0; index < 3; index++) events.push((await db.owner.query(`INSERT INTO public.events
      (evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled,
       evt_capacity,evt_credit_cost,evt_registration_starts_at,evt_registration_ends_at)
      VALUES ($1,$2,'Fixture','2030-06-03T12:00:00Z','2030-06-03T14:00:00Z','registered_users','published',false,3,7,'2020-01-01T00:00Z','2030-06-03T10:00Z') RETURNING evt_id`, [venues[0], marker + index])).rows[0].evt_id);
  });
  beforeEach(async () => {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
    await clearBusiness();
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
    await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=ANY($1::bigint[])", [venues]);
    await db.owner.query("UPDATE public.parking_blocks SET pbl_est_id=$1,pbl_credit_cost=70,pbl_cancelled=false WHERE pbl_id=ANY($2::bigint[])", [venues[0], blocks]);
    await db.owner.query("UPDATE public.parking_blocks SET pbl_starts_at=$1,pbl_ends_at=$2 WHERE pbl_id=$3", [startsAt, endsAt, blocks[0]]);
    await db.owner.query("UPDATE public.events SET evt_est_id=$1,evt_publication_status='published',evt_cancelled=false,evt_starts_at='2030-06-03T12:00:00Z',evt_expected_end_at='2030-06-03T14:00:00Z' WHERE evt_id=ANY($2::bigint[])", [venues[0], events]);
    await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
    await db.clearRequestLimits({ emails: [...users.keys()].map(email) });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await clearBusiness();
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [venues]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it("reads a real confirmation through Location and the own list without CSRF or business writes", async () => {
    const { agent, token } = await login();
    const confirmed = await agent.post(`/api/v1/parking-blocks/${blocks[0]}/reservations`)
      .set("Origin", origin).set("X-CSRF-Token", token).expect(201), before = await business();
    const detail = await agent.get(confirmed.headers.location).expect(200).expect("Cache-Control", "no-store").expect("Content-Type", /application\/json/u);
    expect(detail.body).toEqual(confirmed.body); expect(Object.keys(detail.body).sort()).toEqual([...fields].sort());
    const list = await agent.get(endpoint).expect(200).expect("Cache-Control", "no-store");
    expect(list.body).toEqual({ items: [detail.body], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    expect(await business()).toEqual(before);
  });

  it("keeps confirmed and cancelled history at inactive establishments, with historical venue and current block data", async () => {
    const future = await history({ status: "confirmed" }), past = await history({ block: blocks[1], status: "confirmed" });
    const cancelled = await history({ block: blocks[2], credits: 37 });
    await db.owner.query("UPDATE public.parking_blocks SET pbl_est_id=$1,pbl_credit_cost=99,pbl_cancelled=true WHERE pbl_id=$2", [venues[1], blocks[2]]);
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=ANY($1::bigint[])", [venues]);
    const { agent } = await login(), before = await business();
    const list = await agent.get(endpoint).expect(200);
    expect(list.body.items.map(row => row.id)).toEqual([cancelled, past, future]);
    expect(list.body.items.map(row => row.canCancel)).toEqual([false, false, true]);
    const detail = await agent.get(`${endpoint}/${cancelled}`).expect(200).expect("Cache-Control", "no-store");
    expect(detail.body).toEqual({ id: cancelled, resourceType: "parking", resourceId: blocks[2], establishmentId: venues[0], resourceTitle: null,
      startsAt: "2030-06-02T08:00:00.000Z", endsAt: "2030-06-02T09:00:00.000Z", status: "cancelled", creditsSpent: 37,
      confirmedAt: "2026-01-01T00:00:00.000Z", cancelledAt: "2026-02-01T00:00:00.000Z", cancellationOrigin: "resource_cancellation", canCancel: false });
    for (const id of [future, past]) await agent.get(`${endpoint}/${id}`).expect(200);
    expect(await business()).toEqual(before);
  });

  it("recalculates canCancel from the current PostgreSQL instant and block schedule on every read", async () => {
    const id = await history({ status: "confirmed" }), { agent } = await login();
    expect((await agent.get(`${endpoint}/${id}`).expect(200)).body).toMatchObject({ startsAt, endsAt, canCancel: true });
    // Fixture clock boundary only; the normal edit service prohibits moving a confirmed block.
    await db.owner.query("UPDATE public.parking_blocks SET pbl_starts_at=statement_timestamp(),pbl_ends_at=statement_timestamp()+interval '1 hour' WHERE pbl_id=$1", [blocks[0]]);
    const detail = await agent.get(`${endpoint}/${id}`).expect(200), list = await agent.get(endpoint).expect(200);
    expect(detail.body.canCancel).toBe(false); expect(detail.body.startsAt).not.toBe(startsAt);
    expect(list.body.items).toEqual([detail.body]);
  });

  it("paginates by confirmation descending and BIGINT id descending, including empty and distant pages", async () => {
    const low = await history({ id: "999999999999999999" }), high = await history({ id: "1000000000000000000" });
    const newer = await history({ at: "2026-01-02T00:00:00Z" }), older = await history({ at: "2025-12-31T00:00:00Z" });
    await history({ label: "admin" });
    const { agent } = await login();
    expect((await agent.get(endpoint).expect(200)).body.items.map(row => row.id)).toEqual([newer, high, low, older]);
    for (const [page, ids, hasNextPage] of [[1, [newer, high], true], [2, [low, older], false], [3, [], false]]) {
      const response = await agent.get(`${endpoint}?page=${page}&pageSize=2`).expect(200);
      expect(Object.keys(response.body).sort()).toEqual(["items", "pagination"]);
      expect(response.body.items.map(row => row.id)).toEqual(ids);
      expect(response.body.pagination).toEqual({ page, pageSize: 2, hasNextPage });
    }
    expect((await agent.get(`${endpoint}?page=9007199254740991&pageSize=100`).expect(200)).body)
      .toEqual({ items: [], pagination: { page: 9007199254740991, pageSize: 100, hasNextPage: false } });
  });

  it.each(["alice", "admin"])("restricts %s to their own rows and gives indistinguishable 404s for foreign and absent reservations", async label => {
    const own = await history({ label }), foreign = await history({ label: label === "alice" ? "admin" : "alice" });
    const { agent } = await login(label);
    expect((await agent.get(endpoint).expect(200)).body.items.map(row => row.id)).toEqual([own]);
    await agent.get(`${endpoint}/${own}`).expect(200);
    const denied = problem(await agent.get(`${endpoint}/${foreign}`).expect(404));
    expect(problem(await agent.get(`${endpoint}/9223372036854775807`).expect(404))).toEqual(denied);
  });

  it("validates only the established pagination and canonical identifiers, without accepting owner or resource filters", async () => {
    const id = await history(), { agent } = await login(), before = await business();
    for (const query of ["page=0", "page=-1", "page=1.5", "page=", "page=9007199254740992", "pageSize=0", "pageSize=101",
      "page=1&page=2", "pageSize=2&pageSize=2", "userId=1", "resourceType=parking", "resourceId=1", "status=confirmed"]) {
      problem(await agent.get(`${endpoint}?${query}`).expect(400));
    }
    for (const value of ["0", "01", "9223372036854775808", "%XX"]) problem(await agent.get(`${endpoint}/${value}`).expect(400));
    problem(await agent.get(`${endpoint}/${id}?page=1`).expect(400));
    const { agent: empty } = await login("admin");
    expect((await empty.get(endpoint).expect(200)).body).toEqual({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    expect(await business()).toEqual(before);
  });

  it("requires an active authenticated account and rejects revoked and expired sessions on both routes", async () => {
    const id = await history(), paths = [endpoint, `${endpoint}/${id}`], { agent } = await login();
    for (const path of paths) problem(await request(app).get(path).expect(401));
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("alice")]);
    for (const path of paths) problem(await agent.get(path).expect(403));
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("alice")]);
    await db.owner.query("DELETE FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("alice")]);
    for (const path of paths) problem(await agent.get(path).expect(401));
    const { agent: expired } = await login();
    const now = Date.now(), authenticatedAt = now - 31 * 24 * 60 * 60 * 1000;
    await db.owner.query(`UPDATE public.http_sessions SET sess=(sess::jsonb || jsonb_build_object(
      'createdAt',$2::bigint,'authenticatedAt',$2::bigint,'lastActivityAt',$3::bigint))::json
      WHERE sess->'user'->>'id'=$1`, [users.get("alice"), authenticatedAt, now]);
    for (const path of paths) problem(await expired.get(path).expect(401));
  });
  it("retrieves an event confirmation through Location and the combined own list", async () => {
    const { agent, token } = await login();
    const confirmed = await agent.post(`/api/v1/events/${events[0]}/reservations`).set("Origin", origin).set("X-CSRF-Token", token).expect(201);
    const detail = await agent.get(confirmed.headers.location).expect(200).expect("Cache-Control", "no-store");
    expect(detail.body).toEqual(confirmed.body); expect(detail.body).toMatchObject({ resourceType: "event", resourceId: events[0], resourceTitle: marker + "0", creditsSpent: 7 });
    expect((await agent.get(endpoint).expect(200)).body.items).toEqual([detail.body]);
  });
  it("orders and paginates event and parking reservations together, preserving ownership and history", async () => {
    const parking = await history({ status: "confirmed", id: "999999999999999999" });
    const event = await eventHistory({ status: "cancelled", id: "1000000000000000000", credits: 37 });
    const foreign = await eventHistory({ label: "admin", event: events[1] });
    await db.owner.query("UPDATE public.events SET evt_est_id=$1,evt_title=$2,evt_publication_status='withdrawn',evt_cancelled=true WHERE evt_id=$3", [venues[1], "Título actual", events[0]]);
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=ANY($1::bigint[])", [venues]);
    const { agent } = await login();
    const first = await agent.get(`${endpoint}?page=1&pageSize=1`).expect(200), second = await agent.get(`${endpoint}?page=2&pageSize=1`).expect(200);
    expect(first.body.pagination).toEqual({ page: 1, pageSize: 1, hasNextPage: true }); expect(first.body.items[0]).toMatchObject({ id: event, resourceType: "event", resourceTitle: "Título actual", establishmentId: venues[0], status: "cancelled", creditsSpent: 37, cancellationOrigin: "resource_cancellation", canCancel: false });
    expect(second.body.pagination.hasNextPage).toBe(false); expect(second.body.items[0]).toMatchObject({ id: parking, resourceType: "parking" });
    expect((await agent.get(`${endpoint}/${event}`).expect(200)).body).toEqual(first.body.items[0]);
    const denied = problem(await agent.get(`${endpoint}/${foreign}`).expect(404));
    expect(problem(await agent.get(`${endpoint}/9223372036854775807`).expect(404))).toEqual(denied);
  });
  it("uses an inclusive 24-hour deadline for event canCancel in detail and list", async () => {
    const id = await eventHistory(), { agent } = await login();
    await db.owner.query("UPDATE public.events SET evt_starts_at='2030-06-03T12:00:00Z' WHERE evt_id=$1", [events[0]]);
    // Keep the SQL query and PostgreSQL execution real while fixing only its statement clock.
    let instant = "2030-06-02T12:00:00.000000Z"; const query = pool.query.bind(pool);
    const spy = vi.spyOn(pool, "query").mockImplementation((sql, ...args) => query(typeof sql === "string" && sql.includes("FROM public.reservations reservation")
      ? sql.replaceAll("statement_timestamp()", `'${instant}'::timestamptz`) : sql, ...args));
    try {
      expect((await agent.get(`${endpoint}/${id}`).expect(200)).body.canCancel).toBe(true);
      instant = "2030-06-02T12:00:00.000001Z";
      expect((await agent.get(`${endpoint}/${id}`).expect(200)).body.canCancel).toBe(false);
      expect((await agent.get(endpoint).expect(200)).body.items[0].canCancel).toBe(false);
    } finally { spy.mockRestore(); }
  });

});
