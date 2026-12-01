import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";
import * as establishmentsRepository from "../src/modules/establishments/establishments.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-193/194 events with PostgreSQL", () => {
  let db, restore, pool, store, app, fixtures, eventId;
  const users = new Map(), sessions = new Set(), events = [];
  const marker = `event-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseÃ±a ficticia de pruebas ðŸ”‘";
  const email = role => `${marker}-${role}@example.test`;
  const path = () => `/api/v1/establishments/${fixtures.venues.full.est_id}/events`;
  const input = { title: "Evento", description: "DescripciÃ³n", startsAt: "2035-04-02T12:00:00Z",
    expectedEndAt: "2035-04-02T14:00:00Z", accessMode: "registered_users", capacity: 2, creditCost: 3,
    registrationStartsAt: "2035-03-01T12:00:00Z", registrationEndsAt: "2035-04-01T12:00:00Z" };
  async function login(role) {
    const agent = request.agent(app);
    const csrf = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", csrf).send({ email: email(role), password }).expect(200);
    const token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    return { agent, token };
  }
  const send = (session, method, url, body) => session.agent[method](url).set("Origin", origin).set("X-CSRF-Token", session.token).send(body);
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js");
    const { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    fixtures = await db.load(); const hash = await hashPassword(password);
    for (const role of ["admin", "manager", "user"]) users.set(role, await usersRepository.insertUser(db.owner,
      { name: "Prueba", lastName: "Evento", phone: "+34 000", email: email(role) }, hash));
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2",
      [fixtures.venues.full.est_id, users.get("manager")]);
  }, 20000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) });
        await db.cleanup(); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });
  it("creates and reads exact contextual representations, with CSRF and audit", async () => {
    const manager = await login("manager");
    const response = await send(manager, "post", path(), input).expect(201).expect("Cache-Control", "no-store");
    eventId = response.body.id; events.push(eventId);
    expect(response.headers.location).toBe(`${path()}/${eventId}`);
    expect(Object.keys(response.body)).toHaveLength(16);
    expect(response.body).toMatchObject({ type: "event", establishmentId: fixtures.venues.full.est_id, publicationStatus: "unpublished", cancelled: false, availablePlaces: 2 });
    expect((await manager.agent.get(path()).expect(200)).body.items[0]).toHaveProperty("publicationStatus", "unpublished");
    expect((await manager.agent.get(`${path()}/${eventId}`).expect(200)).body).toEqual(response.body);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_evt_id=$1", [eventId])).rows[0].n).toBe(1);
    await manager.agent.patch(`${path()}/${eventId}`).set("Origin", origin).send({ title: "Sin CSRF" }).expect(403);
  });
  it("filters the complete event set before paginating in the established order", async () => {
    const manager = await login("manager"), name = `Filtro ${Date.now()}`, ids = [];
    for (let i = 0; i < 2; i++) { const result = await send(manager, "post", path(), { ...input, title: name }).expect(201); ids.push(result.body.id); events.push(result.body.id); }
    const params = `name=${encodeURIComponent(name)}&status=unpublished&pageSize=1`;
    const first = (await manager.agent.get(`${path()}?${params}&page=1`).expect(200)).body;
    const second = (await manager.agent.get(`${path()}?${params}&page=2`).expect(200)).body;
    expect(first.items.map(item => item.id)).toEqual([ids[0]]); expect(first.pagination).toEqual({ page: 1, pageSize: 1, hasNextPage: true });
    expect(second.items.map(item => item.id)).toEqual([ids[1]]); expect(second.pagination.hasNextPage).toBe(false);
    await manager.agent.get(`${path()}?status=unknown`).expect(400);
  });
  it("audits only actual event changes, preserving timestamp offsets and microseconds", async () => {
    const manager = await login("manager"), created = await send(manager, "post", path(), input).expect(201);
    const id = created.body.id, url = `${path()}/${id}`; events.push(id);
    const records = async () => (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_evt_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [id])).rows;
    const changes = { title: "Updated event", startsAt: "2035-04-02T14:00:00+02:00" };
    await send(manager, "patch", url, changes).expect(200);
    expect(await records()).toEqual([{ orc_previous_values: { title: input.title }, orc_new_values: { title: changes.title } }]);
    await send(manager, "patch", url, changes).expect(200);
    expect(await records()).toHaveLength(1);
    const precise = { startsAt: "2035-04-02T12:00:00.000001Z" };
    await send(manager, "patch", url, precise).expect(200);
    expect((await records())[1].orc_new_values).toEqual({ startsAt: expect.stringContaining(".000001") });
    await send(manager, "patch", url, precise).expect(200);
    await send(manager, "patch", url, { capacity: 0 }).expect(422);
    expect(await records()).toHaveLength(2);
  });
  it("enforces authorization, strict input and contextual privacy", async () => {
    const manager = await login("manager"), user = await login("user"), admin = await login("admin");
    await request(app).get(path()).expect(401); await user.agent.get(path()).expect(403);
    await manager.agent.get(`/api/v1/establishments/${fixtures.venues.inactive.est_id}/events`).expect(403);
    await admin.agent.get(`${path()}?page=0`).expect(400); await admin.agent.get(`${path()}/bad`).expect(400);
    await admin.agent.get(`${path()}/9223372036854775807`).expect(404);
    await send(manager, "post", path(), { ...input, cancelled: true }).expect(422);
    await send(manager, "post", path(), { ...input, startsAt: "2035-01-01" }).expect(422);
    await send(manager, "patch", `${path()}/${eventId}`, { establishmentId: fixtures.venues.inactive.est_id }).expect(403);
    await send(manager, "patch", `${path()}/${eventId}`, {}).expect(422);
    await manager.agent.patch(`${path()}/${eventId}`).set("Origin", "http://example.test").set("X-CSRF-Token", manager.token).send({ title: "Rechazado" }).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
    try { await manager.agent.get(path()).expect(403); } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]); }
  });
  it("protects confirmed bookings and preserves cancelled history after conversion and reassignment", async () => {
    const admin = await login("admin");
    await db.owner.query(`INSERT INTO public.reservations (rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0)`, [users.get("user"), eventId, fixtures.venues.full.est_id]);
    await db.owner.query(`INSERT INTO public.reservations (rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0)`, [users.get("manager"), eventId, fixtures.venues.full.est_id]);
    await send(admin, "patch", `${path()}/${eventId}`, { title: "Nuevo", capacity: 3 }).expect(200);
    await send(admin, "patch", `${path()}/${eventId}`, { capacity: 1 }).expect(409);
    await send(admin, "patch", `${path()}/${eventId}`, { capacity: 0 }).expect(422);
    await send(admin, "patch", `${path()}/${eventId}`, { creditCost: 4 }).expect(409);
    await send(admin, "patch", `${path()}/${eventId}`, { establishmentId: fixtures.venues.inactive.est_id }).expect(409);
    await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation' WHERE rsv_evt_id=$1", [eventId]);
    await send(admin, "patch", `${path()}/${eventId}`, { accessMode: "informational" }).expect(422);
    const changed = await send(admin, "patch", `${path()}/${eventId}`, { accessMode: "informational", capacity: null, creditCost: null,
      registrationStartsAt: null, registrationEndsAt: null, establishmentId: fixtures.venues.inactive.est_id }).expect(200);
    expect(changed.body).toMatchObject({ establishmentId: fixtures.venues.inactive.est_id, availablePlaces: null });
    await admin.agent.get(`${path()}/${eventId}`).expect(404);
    expect((await db.owner.query("SELECT rsv_est_historical_id FROM public.reservations WHERE rsv_evt_id=$1", [eventId])).rows[0].rsv_est_historical_id).toBe(fixtures.venues.full.est_id);
  });
  it("orders contextual results and includes informational events without reservation fields", async () => {
    const admin = await login("admin");
    const created = await send(admin, "post", path(), { title: "Informativo", description: "Texto", startsAt: "2036-01-01T10:00:00Z",
      expectedEndAt: "2036-01-01T12:00:00Z", accessMode: "informational" }).expect(201);
    events.push(created.body.id);
    expect(created.body).toMatchObject({ capacity: null, creditCost: null, registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null });
    const list = await admin.agent.get(path()).expect(200);
    expect(list.body.items[0].id).toBe(created.body.id);
    expect(Object.keys(list.body.items[0])).toHaveLength(9);
    const spy = vi.spyOn(auditRepository, "insertEventOperation").mockRejectedValueOnce(new Error("audit failure"));
    try { await send(admin, "patch", `${path()}/${created.body.id}`, { title: "No persistido" }).expect(500); } finally { spy.mockRestore(); }
    expect((await admin.agent.get(`${path()}/${created.body.id}`).expect(200)).body.title).toBe("Informativo");
  });
  it("rechecks confirmed bookings after waiting for the establishment lock", async () => {
    const admin = await login("admin");
    const created = await send(admin, "post", path(), input).expect(201);
    const id = created.body.id; events.push(id);
    let signal; const reachedLock = new Promise(resolve => { signal = resolve; });
    const originalLock = establishmentsRepository.lockEstablishment;
    const spy = vi.spyOn(establishmentsRepository, "lockEstablishment").mockImplementation((...args) => {
      const result = originalLock(...args); signal(); return result;
    });
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("SELECT est_id FROM public.establishments WHERE est_id=$1 FOR UPDATE", [fixtures.venues.full.est_id]);
      await db.owner.query("SELECT evt_id FROM public.events WHERE evt_id=$1 FOR UPDATE", [id]);
      await db.owner.query(`INSERT INTO public.reservations (rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0)`, [users.get("user"), id, fixtures.venues.full.est_id]);
      const pending = send(admin, "patch", `${path()}/${id}`, { creditCost: 9 }).then(response => response);
      await reachedLock;
      await db.owner.query("COMMIT");
      expect((await pending).status).toBe(409);
      expect((await admin.agent.get(`${path()}/${id}`).expect(200)).body.creditCost).toBe(3);
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; } finally { spy.mockRestore(); }
  });
  it("rolls back creation when mandatory audit fails", async () => {
    const admin = await login("admin");
    const spy = vi.spyOn(auditRepository, "insertEventOperation").mockRejectedValueOnce(new Error("audit failure"));
    try { await send(admin, "post", path(), { ...input, title: marker }).expect(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.events WHERE evt_title=$1", [marker])).rows[0].n).toBe(0);
  });
});
