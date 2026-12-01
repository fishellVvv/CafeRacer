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
import * as routesRepository from "../src/modules/routes/routes.repository.js";
import * as establishmentsRepository from "../src/modules/establishments/establishments.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-196/197 private organized rides", () => {
  let db, restore, pool, store, app, fixtures;
  const users = new Map(), sessions = new Set(), routes = [], rides = [];
  const marker = `rides-${randomUUID()}`, origin = "http://localhost:5173", password = "test password 123";
  const email = role => `${marker}-${role}@example.test`;
  const path = () => `/api/v1/establishments/${fixtures.venues.full.est_id}/organized-rides`;
  const input = routeId => ({ title: "Salida", meetingPoint: "Plaza", routeId, startsAt: "2035-04-02T12:00:00Z",
    expectedEndAt: "2035-04-02T14:00:00Z", capacity: 2, creditCost: 0,
    registrationStartsAt: "2035-03-01T12:00:00Z", registrationEndsAt: "2035-04-02T12:00:00Z" });
  async function login(role) {
    const agent = request.agent(app);
    const token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(role), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  const send = (session, url, body) => session.agent.post(url).set("Origin", origin).set("X-CSRF-Token", session.token).send(body);
  const patch = (session, url, body) => session.agent.patch(url).set("Origin", origin).set("X-CSRF-Token", session.token).send(body);
  async function route(status, responsible, complete = true, explicitId = null) {
    const id = (await db.owner.query(`INSERT INTO public.routes
      (rte_id,rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      OVERRIDING SYSTEM VALUE VALUES (COALESCE($4::bigint,nextval(pg_get_serial_sequence('public.routes','rte_id'))),$1,'easy','linear',$2,$3,$3) RETURNING rte_id`, [marker, status, responsible, explicitId])).rows[0].rte_id;
    routes.push(id);
    if (complete) await db.owner.query(`INSERT INTO public.route_points
      (rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude)
      VALUES ($1,10,'departure',40,-3),($1,30,'arrival',41,-4)`, [id]);
    return id;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"); const { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    fixtures = await db.load(); const hash = await hashPassword(password);
    for (const role of ["admin", "manager", "user"]) users.set(role, await usersRepository.insertUser(db.owner,
      { name: "Test", lastName: "Ride", phone: "+34 000", email: email(role) }, hash));
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2",
      [fixtures.venues.full.est_id, users.get("manager")]);
  }, 20000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_ord_id=ANY($1::bigint[])", [rides]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_ord_id=ANY($1::bigint[])", [rides]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [rides]);
        await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=ANY($1::bigint[])", [routes]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [routes]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.cleanup(); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });
  it("creates and reads private local and public routes with exact representations", async () => {
    const manager = await login("manager"); const local = await route("unpublished", fixtures.venues.full.est_id, true, "9007199254740993");
    const published = await route("published", null);
    for (const id of [local, published]) {
      const res = await send(manager, path(), input(id)).expect(201).expect("Cache-Control", "no-store"); rides.push(res.body.id);
      expect(res.headers.location).toBe(`${path()}/${res.body.id}`);
      expect(Object.keys(res.body)).toHaveLength(18);
      expect(res.body).toMatchObject({ type: "ride", publicationStatus: "unpublished", cancelled: false, description: null,
        participationConditions: null, creditCost: 0, availablePlaces: 2, route: { id } });
      expect(res.body.route.points.map(point => point.sortOrder)).toEqual([10, 30]);
      expect((await manager.agent.get(`${path()}/${res.body.id}`).expect(200)).body).toEqual(res.body);
    }
    const list = await manager.agent.get(path()).expect(200);
    expect(list.body.items.map(item => item.id)).toEqual(rides);
    expect(Object.keys(list.body.items[0])).toHaveLength(9);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_ord_id=ANY($1::bigint[])", [rides])).rows[0].n).toBe(2);
    await request(app).get(`/api/v1/routes/${local}`).expect(404);
    await manager.agent.put(`/api/v1/routes/${local}/points`).set("Origin", origin).set("X-CSRF-Token", manager.token)
      .send({ points: [] }).expect(422);
    expect((await manager.agent.get(`${path()}/${rides[0]}`).expect(200)).body.route.points).toHaveLength(2);
  });
  it("filters the complete ride set before paginating in the established order", async () => {
    const manager = await login("manager"), name = `Filtro ${Date.now()}`, ids = [];
    for (let i = 0; i < 2; i++) { const result = await send(manager, path(), { ...input(routes[0]), title: name }).expect(201); ids.push(result.body.id); rides.push(result.body.id); }
    const params = `name=${encodeURIComponent(name)}&status=unpublished&pageSize=1`;
    const first = (await manager.agent.get(`${path()}?${params}&page=1`).expect(200)).body;
    const second = (await manager.agent.get(`${path()}?${params}&page=2`).expect(200)).body;
    expect(first.items.map(item => item.id)).toEqual([ids[0]]); expect(first.pagination).toEqual({ page: 1, pageSize: 1, hasNextPage: true });
    expect(second.items.map(item => item.id)).toEqual([ids[1]]); expect(second.pagination.hasNextPage).toBe(false);
    await manager.agent.get(`${path()}?status=unknown`).expect(400);
  });
  it("audits only actual ride changes, preserving timestamp offsets and microseconds", async () => {
    const manager = await login("manager"), created = await send(manager, path(), input(routes[0])).expect(201);
    const id = created.body.id, url = `${path()}/${id}`; rides.push(id);
    const records = async () => (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_ord_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [id])).rows;
    const changes = { title: "Updated ride", startsAt: "2035-04-02T14:00:00+02:00" };
    await patch(manager, url, changes).expect(200);
    expect(await records()).toEqual([{ orc_previous_values: { title: "Salida" }, orc_new_values: { title: changes.title } }]);
    await patch(manager, url, changes).expect(200);
    expect(await records()).toHaveLength(1);
    const precise = { startsAt: "2035-04-02T12:00:00.000001Z" };
    await patch(manager, url, precise).expect(200);
    expect((await records())[1].orc_new_values).toEqual({ startsAt: expect.stringContaining(".000001") });
    await patch(manager, url, precise).expect(200);
    expect(await records()).toHaveLength(2);
  });
  it("enforces contextual roles, CSRF, input and privacy", async () => {
    const manager = await login("manager"), user = await login("user"), admin = await login("admin");
    await request(app).get(path()).expect(401); await user.agent.get(path()).expect(403);
    await manager.agent.get(`/api/v1/establishments/${fixtures.venues.inactive.est_id}/organized-rides`).expect(403);
    await admin.agent.get(`${path()}?page=0`).expect(400); await admin.agent.get(`${path()}/bad`).expect(400);
    await admin.agent.get(`${path()}/9223372036854775807`).expect(404);
    await manager.agent.post(path()).set("Origin", origin).send(input(routes[0])).expect(403);
    await manager.agent.post(path()).set("Origin", "http://example.test").set("X-CSRF-Token", manager.token).send(input(routes[0])).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
    try { await manager.agent.get(path()).expect(403); } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]); }
    await send(manager, path(), { ...input(routes[0]), publicationStatus: "published" }).expect(422);
    await send(manager, path(), { ...input(routes[0]), routeId: "invalid" }).expect(422);
    await send(manager, path(), input("9223372036854775807")).expect(422);
    await send(manager, path(), { ...input(routes[0]), registrationEndsAt: "2035-03-01T12:00:00Z" }).expect(422);
  });
  it("enforces private route eligibility and complete paths", async () => {
    const manager = await login("manager"), admin = await login("admin");
    const foreign = await route("unpublished", fixtures.venues.inactive.est_id);
    const central = await route("unpublished", null); const incomplete = await route("unpublished", fixtures.venues.full.est_id, false);
    for (const session of [manager, admin]) await send(session, path(), input(foreign)).expect(403);
    await send(manager, path(), input(central)).expect(403);
    const res = await send(admin, path(), input(central)).expect(201); rides.push(res.body.id);
    await send(manager, path(), input(incomplete)).expect(409);
    const localForAdmin = await send(admin, path(), input(routes[0])).expect(201); rides.push(localForAdmin.body.id);
  });
  it("rolls back when mandatory audit fails", async () => {
    const admin = await login("admin"); const spy = vi.spyOn(auditRepository, "insertRideCreation").mockRejectedValueOnce(new Error("audit"));
    try { await send(admin, path(), { ...input(routes[0]), title: marker }).expect(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT count(*)::int n FROM public.organized_rides WHERE ord_title=$1", [marker])).rows[0].n).toBe(0);
  });
  it("edits partial fields, validates access and retains withdrawn route associations", async () => {
    const manager = await login("manager"), admin = await login("admin"), user = await login("user");
    const r = await route("published", null); const created = await send(manager, path(), input(r)).expect(201);
    const id = created.body.id; rides.push(id); const url = `${path()}/${id}`;
    await db.owner.query("UPDATE public.routes SET rte_publication_status='withdrawn' WHERE rte_id=$1", [r]);
    const updated = await patch(manager, url, { description: "Descripcion nueva", participationConditions: "Casco" }).expect(200);
    expect(updated.body).toMatchObject({ description: "Descripcion nueva", participationConditions: "Casco", meetingPoint: "Plaza", capacity: 2, route: { id: r } });
    await patch(manager, url, { description: null }).expect(200);
    await patch(manager, url, { establishmentId: fixtures.venues.inactive.est_id }).expect(403);
    await patch(user, url, { title: "No" }).expect(403);
    await request(app).patch(url).send({ title: "No" }).expect(403);
    await patch(manager, url, {}).expect(422); await patch(manager, url, { cancelled: true }).expect(422);
    await patch(manager, url, { startsAt: "2035-04-03T12:00:00Z" }).expect(422);
    await patch(admin, `${path()}/invalid`, { title: "No" }).expect(400);
    await patch(admin, `${path()}/9223372036854775807`, { title: "No" }).expect(404);
    await manager.agent.patch(url).set("Origin", origin).send({ title: "No CSRF" }).expect(403);
  });
  it("validates new route and administrator reassignment against the destination", async () => {
    const admin = await login("admin"), manager = await login("manager");
    const initial = await route("unpublished", fixtures.venues.full.est_id);
    const replacement = await route("published", null);
    const foreign = await route("unpublished", fixtures.venues.inactive.est_id);
    const incomplete = await route("unpublished", fixtures.venues.full.est_id, false);
    const created = await send(admin, path(), input(initial)).expect(201); const id = created.body.id; rides.push(id);
    const url = `${path()}/${id}`;
    await patch(manager, url, { routeId: foreign }).expect(403);
    await patch(admin, url, { routeId: incomplete }).expect(409);
    await patch(admin, url, { routeId: "9223372036854775807" }).expect(422);
    await patch(admin, url, { establishmentId: fixtures.venues.inactive.est_id }).expect(403);
    const changed = await patch(admin, url, { routeId: replacement, establishmentId: fixtures.venues.inactive.est_id }).expect(200);
    expect(changed.body).toMatchObject({ establishmentId: fixtures.venues.inactive.est_id, route: { id: replacement } });
    await admin.agent.get(url).expect(404);
    await admin.agent.get(`/api/v1/establishments/${fixtures.venues.inactive.est_id}/organized-rides/${id}`).expect(200);
    await patch(manager, url, { title: "No" }).expect(404);
  });
  it("protects confirmed bookings and preserves cancelled historical references", async () => {
    const admin = await login("admin"); const r = await route("published", null);
    const created = await send(admin, path(), input(r)).expect(201); const id = created.body.id; rides.push(id); const url = `${path()}/${id}`;
    for (const label of ["user", "manager"]) await db.owner.query(`INSERT INTO public.reservations
      (rsv_usr_id,rsv_ord_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0)`, [users.get(label), id, fixtures.venues.full.est_id]);
    await patch(admin, url, { description: "Permitido", capacity: 3 }).expect(200);
    await patch(admin, url, { capacity: 1 }).expect(409); await patch(admin, url, { capacity: 0 }).expect(422);
    for (const change of [{ creditCost: 1 }, { meetingPoint: "Otro" }, { expectedEndAt: "2035-04-02T15:00:00Z" },
      { startsAt: "2035-04-02T13:00:00Z" }, { establishmentId: fixtures.venues.inactive.est_id }, { routeId: routes[0] }])
      await patch(admin, url, change).expect(409);
    await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation' WHERE rsv_ord_id=$1", [id]);
    await patch(admin, url, { establishmentId: fixtures.venues.inactive.est_id }).expect(200);
    const historical = await db.owner.query("SELECT rsv_est_historical_id FROM public.reservations WHERE rsv_ord_id=$1", [id]);
    expect(historical.rows.map(row => row.rsv_est_historical_id)).toEqual([fixtures.venues.full.est_id, fixtures.venues.full.est_id]);
  });
  it("rolls back ride edits if audit fails", async () => {
    const admin = await login("admin"), created = await send(admin, path(), input(routes[0])).expect(201);
    const id = created.body.id; rides.push(id); const spy = vi.spyOn(auditRepository, "insertRideUpdate").mockRejectedValueOnce(new Error("audit"));
    try { await patch(admin, `${path()}/${id}`, { title: "No guardado" }).expect(500); } finally { spy.mockRestore(); }
    expect((await admin.agent.get(`${path()}/${id}`).expect(200)).body.title).toBe("Salida");
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_ord_id=$1", [id])).rows[0].n).toBe(1);
  });
  it("recounts confirmed bookings after waiting for a concurrent transaction", async () => {
    const admin = await login("admin"), created = await send(admin, path(), input(routes[0])).expect(201);
    const id = created.body.id; rides.push(id);
    let signal; const reachedLock = new Promise(resolve => { signal = resolve; });
    const original = establishmentsRepository.lockEstablishment;
    const spy = vi.spyOn(establishmentsRepository, "lockEstablishment").mockImplementation((...args) => {
      const pending = original(...args); signal(); return pending;
    });
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("SELECT est_id FROM public.establishments WHERE est_id=$1 FOR UPDATE", [fixtures.venues.full.est_id]);
      await db.owner.query("SELECT ord_id FROM public.organized_rides WHERE ord_id=$1 FOR UPDATE", [id]);
      await db.owner.query(`INSERT INTO public.reservations (rsv_usr_id,rsv_ord_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0)`, [users.get("user"), id, fixtures.venues.full.est_id]);
      const pending = patch(admin, `${path()}/${id}`, { creditCost: 1 }).then(response => response);
      await reachedLock; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(409);
      expect((await admin.agent.get(`${path()}/${id}`).expect(200)).body.creditCost).toBe(0);
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; } finally { spy.mockRestore(); }
  });
  it("restarts with the correct route roots when another transaction changes the association", async () => {
    const admin = await login("admin"), oldRoute = routes[0], newRoute = await route("published", null);
    const created = await send(admin, path(), input(oldRoute)).expect(201); const id = created.body.id; rides.push(id);
    let signal; const reachedLock = new Promise(resolve => { signal = resolve; });
    const original = routesRepository.lockManagedRoute;
    const spy = vi.spyOn(routesRepository, "lockManagedRoute").mockImplementation((client, routeId) => {
      const pending = original(client, routeId); if (routeId === oldRoute) signal(); return pending;
    });
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_id=$1 FOR UPDATE", [oldRoute]);
      await db.owner.query("UPDATE public.organized_rides SET ord_rte_id=$1 WHERE ord_id=$2", [newRoute, id]);
      const pending = patch(admin, `${path()}/${id}`, { title: "Actualizada" }).then(response => response);
      await reachedLock; await db.owner.query("COMMIT");
      const response = await pending;
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ title: "Actualizada", route: { id: newRoute } });
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; } finally { spy.mockRestore(); }
  });
  it("revalidates a replacement route after waiting for concurrent point changes", async () => {
    const admin = await login("admin"), target = await route("unpublished", null);
    const created = await send(admin, path(), input(routes[0])).expect(201); const id = created.body.id; rides.push(id);
    let signal; const reachedLock = new Promise(resolve => { signal = resolve; });
    const original = routesRepository.lockManagedRoute;
    const spy = vi.spyOn(routesRepository, "lockManagedRoute").mockImplementation((client, routeId) => {
      const pending = original(client, routeId); if (routeId === target) signal(); return pending;
    });
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_id=$1 FOR UPDATE", [target]);
      await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=$1 AND rpt_point_role='arrival'", [target]);
      const pending = patch(admin, `${path()}/${id}`, { routeId: target }).then(response => response);
      await reachedLock; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(409);
      expect((await admin.agent.get(`${path()}/${id}`).expect(200)).body.route.id).toBe(routes[0]);
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; } finally { spy.mockRestore(); }
  });
  it("revalidates the route after another transaction changes its points", async () => {
    const admin = await login("admin"), id = await route("unpublished", null);
    let signal; const reachedLock = new Promise(resolve => { signal = resolve; });
    const original = routesRepository.lockManagedRoute;
    const spy = vi.spyOn(routesRepository, "lockManagedRoute").mockImplementation((...args) => {
      const pending = original(...args); signal(); return pending;
    });
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_id=$1 FOR UPDATE", [id]);
      await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=$1 AND rpt_point_role='arrival'", [id]);
      const pending = send(admin, path(), input(id)).then(response => response);
      await reachedLock; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(409);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.organized_rides WHERE ord_rte_id=$1", [id])).rows[0].n).toBe(0);
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; } finally { spy.mockRestore(); }
  });
});
