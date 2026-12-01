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
import * as reservationsRepository from "../src/modules/reservations/reservations.repository.js";
import * as routesRepository from "../src/modules/routes/routes.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-146–149 with isolated PostgreSQL", () => {
  let db, restore, pool, store, app, fixtures;
  const users = new Map(), sessions = new Set();
  const resources = { events: [], rides: [], blocks: [], routes: [] };
  const marker = `admin-establishments-${randomUUID()}`, origin = "http://localhost:5173";
  const password = "contraseña ficticia de pruebas 🔑";
  const email = label => `${marker}-${label}@example.test`;

  async function login(label) {
    const agent = request.agent(app);
    const token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: email(label), password }).expect(200);
    return agent;
  }

  function problem(response, status) {
    expect(response.status).toBe(status);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status });
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js");
    const { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool);
    const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    fixtures = await db.load();
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "unassigned", "user"]) {
      users.set(label, await usersRepository.insertUser(db.owner,
        { name: "Prueba", lastName: "Consulta", phone: "+34 000", email: email(label) }, hash));
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2",
      [fixtures.venues.full.est_id, users.get("manager")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager' WHERE usr_id=$1", [users.get("unassigned")]);
  });

  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        const ids = (await db.owner.query("SELECT est_id FROM public.establishments WHERE est_trade_name LIKE $1", [marker + "%"])).rows.map(row => row.est_id);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[]) OR rsv_ord_id=ANY($2::bigint[]) OR rsv_pbl_id=ANY($3::bigint[])",
          [resources.events, resources.rides, resources.blocks]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [resources.events]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [resources.rides]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [resources.blocks]);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_rte_id=ANY($1::bigint[])", [resources.routes]);
        await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=ANY($1::bigint[])", [resources.routes]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [resources.routes]);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_est_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_est_id=ANY($1::bigint[]) AND orc_usr_responsible_id=ANY($2::bigint[])",
          [fixtures?.ids.establishments ?? [], [...users.values()]]);
        await db.owner.query("DELETE FROM public.establishment_services WHERE esv_est_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_est_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])",
          [[...sessions], [...users.values()]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) });
        await db.cleanup(); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it("returns the exact administrative detail and ordered services, including BIGINT identities", async () => {
    const admin = await login("admin"), { venues, services, types } = fixtures;
    const response = await admin.get(`/api/v1/admin/establishments/${venues.full.est_id}`).expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ id: venues.full.est_id, tradeName: venues.full.est_trade_name,
      address: venues.full.est_address, latitude: 40.416775, longitude: -3.70379,
      description: venues.full.est_description, openingHours: venues.full.est_opening_hours,
      contactPhone: venues.full.est_contact_phone, contactEmail: venues.full.est_contact_email,
      operationalNotices: venues.full.est_operational_notices, active: true,
      services: [services.barLow, services.barHigh, services.terrace, services.unnamed, services.books].map(service => ({
        id: service.esv_id, type: { id: service.esv_stp_id,
          name: service.esv_stp_id === types.coffee.stp_id ? types.coffee.stp_name : types.books.stp_name },
        name: service.esv_name, description: service.esv_description, available: service.esv_available,
      })) });
    expect(response.body.id).toBe("9007199254740993");
  });

  it("includes inactive establishments with jointly null coordinates and empty services", async () => {
    const admin = await login("admin");
    const response = await admin.get(`/api/v1/admin/establishments/${fixtures.venues.inactive.est_id}`).expect(200);
    expect(response.body).toMatchObject({ active: false, latitude: null, longitude: null, description: null,
      openingHours: null, contactPhone: null, contactEmail: null, operationalNotices: null, services: [] });
    await request(app).get(`/api/v1/establishments/${fixtures.venues.inactive.est_id}`).expect(404);
    expect((await admin.get("/api/v1/admin/establishments").expect(200)).body.items.some(item => item.id === fixtures.venues.inactive.est_id)).toBe(true);
  });

  it("returns exactly the ordered service type catalogue and rejects query parameters", async () => {
    const admin = await login("admin"), { coffee, books } = fixtures.types;
    expect((await admin.get("/api/v1/admin/service-types").expect(200).expect("Cache-Control", "no-store")).body)
      .toEqual({ items: [{ id: coffee.stp_id, name: coffee.stp_name }, { id: books.stp_id, name: books.stp_name }] });
    for (const query of ["?search=foo", "?page=1", "?sort=x&sort=y"]) problem(await admin.get(`/api/v1/admin/service-types${query}`), 400);
  });

  it("enforces active administrator sessions for both operations", async () => {
    const paths = [`/api/v1/admin/establishments/${fixtures.venues.full.est_id}`, "/api/v1/admin/service-types"];
    const admin = await login("admin"), manager = await login("manager"), user = await login("user");
    for (const path of paths) {
      problem(await request(app).get(path), 401);
      problem(await manager.get(path), 403);
      problem(await user.get(path), 403);
    }
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("admin")]);
    try { for (const path of paths) problem(await admin.get(path), 401); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("admin")]); }
  });

  it("validates identifiers and unknown queries, and returns a private 404 for missing establishments", async () => {
    const admin = await login("admin"), base = "/api/v1/admin/establishments/";
    for (const id of ["0", "01", "abc", "9223372036854775808", "%ZZ"]) problem(await admin.get(base + id), 400);
    problem(await admin.get(base + "9223372036854775806"), 404);
    problem(await admin.get(base + fixtures.venues.full.est_id + "?active=true&active=false"), 400);
  });

  function post(agent, body, token) {
    return agent.post("/api/v1/admin/establishments").set("Origin", origin).set("X-CSRF-Token", token).send(body);
  }
  async function csrf(agent) { return (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken; }
  const creationBody = () => ({ tradeName: marker + " creado", address: "Dirección prueba", active: true,
    latitude: 40.4167754, longitude: -3.7037904, description: "Descripción", contactPhone: "+34 910 000 000",
    contactEmail: "contacto@example.test", services: [
      { typeId: fixtures.types.coffee.stp_id, available: false },
      { typeId: fixtures.types.coffee.stp_id, name: "Barra", description: "Servicio", available: true },
    ] });
  const tables = ["establishments", "establishment_services", "credit_accounts", "credit_movements", "operation_records", "users"];

  it("creates an active establishment, zero account, initial services and exactly one audit in one transaction", async () => {
    const admin = await login("admin"), token = await csrf(admin), body = creationBody();
    const response = await post(admin, body, token).expect(201).expect("Cache-Control", "no-store");
    const result = response.body;
    expect(response.headers.location).toBe(`/api/v1/admin/establishments/${result.id}`);
    expect(Object.keys(result).sort()).toEqual(["id", "tradeName", "address", "latitude", "longitude", "description",
      "openingHours", "contactPhone", "contactEmail", "operationalNotices", "services", "active"].sort());
    expect(result).toMatchObject({ tradeName: body.tradeName, address: body.address, active: true,
      latitude: 40.416775, longitude: -3.70379, description: body.description, contactPhone: body.contactPhone,
      contactEmail: body.contactEmail, openingHours: null, operationalNotices: null });
    expect(result.services).toHaveLength(2);
    expect(result.services.map(service => service.name)).toEqual(["Barra", null]);
    expect(result.services.map(service => ({ type: service.type, description: service.description, available: service.available })))
      .toEqual([{ type: { id: fixtures.types.coffee.stp_id, name: fixtures.types.coffee.stp_name }, description: "Servicio", available: true },
        { type: { id: fixtures.types.coffee.stp_id, name: fixtures.types.coffee.stp_name }, description: null, available: false }]);
    for (const item of result.services) expect(Object.keys(item).sort()).toEqual(["id", "type", "name", "description", "available"].sort());
    expect((await admin.get(response.headers.location).expect(200)).body).toEqual(result);
    expect((await db.owner.query("SELECT cac_balance,cac_usr_id FROM public.credit_accounts WHERE cac_est_id=$1", [result.id])).rows)
      .toEqual([{ cac_balance: 0, cac_usr_id: null }]);
    expect((await db.owner.query(`SELECT orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id
      FROM public.operation_records WHERE orc_est_id=$1`, [result.id])).rows)
      .toEqual([{ orc_operation_type: "create", orc_origin: "human", orc_usr_responsible_id: users.get("admin"), orc_est_id: result.id }]);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.credit_movements WHERE cmv_cac_id IN (SELECT cac_id FROM public.credit_accounts WHERE cac_est_id=$1)", [result.id])).rows[0].n).toBe(0);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.users WHERE usr_est_managed_id=$1", [result.id])).rows[0].n).toBe(0);
  });

  it("creates an inactive establishment without coordinates or services", async () => {
    const admin = await login("admin"), token = await csrf(admin);
    const response = await post(admin, { tradeName: marker + " inactivo", address: "Dirección", active: false }, token).expect(201);
    expect(response.body).toMatchObject({ active: false, latitude: null, longitude: null, services: [], description: null });
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_est_id=$1", [response.body.id])).rows).toEqual([{ cac_balance: 0 }]);
  });

  it("rejects invalid payloads and rolls back when a service type does not exist", async () => {
    const admin = await login("admin"), token = await csrf(admin), before = await db.snapshot(tables), body = creationBody();
    const invalid = [ {}, { ...body, active: true, latitude: null, longitude: null }, { ...body, longitude: null },
      { ...body, latitude: 91 }, { ...body, latitude: "40" }, { ...body, description: " " },
      { ...body, contactEmail: "no-es-correo" }, { ...body, contactPhone: "abc" }, { ...body, id: "1" },
      { ...body, services: null }, { ...body, services: [{ typeId: "01", available: true }] },
      { ...body, services: [{ typeId: fixtures.types.coffee.stp_id }] },
      { ...body, services: [{ typeId: fixtures.types.coffee.stp_id, available: true, id: "1" }] },
      { ...body, services: [...body.services, { typeId: "9223372036854775806", available: true }] } ];
    for (const payload of invalid) problem(await post(admin, payload, token), 422);
    problem(await admin.post("/api/v1/admin/establishments?active=true").set("Origin", origin).set("X-CSRF-Token", token).send(body), 400);
    problem(await admin.post("/api/v1/admin/establishments").set("Origin", origin).set("X-CSRF-Token", token).type("json").send("{"), 400);
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("requires an active administrator and CSRF with an allowed origin", async () => {
    const admin = await login("admin"), manager = await login("manager"), user = await login("user");
    const body = creationBody(), adminToken = await csrf(admin);
    problem(await post(manager, body, await csrf(manager)), 403);
    problem(await post(user, body, await csrf(user)), 403);
    problem(await admin.post("/api/v1/admin/establishments").set("Origin", origin).send(body), 403);
    problem(await admin.post("/api/v1/admin/establishments").set("Origin", "http://invalid.example").set("X-CSRF-Token", adminToken).send(body), 403);
    const anonymous = request.agent(app), anonymousToken = await csrf(anonymous);
    problem(await post(anonymous, body, anonymousToken), 401);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("admin")]);
    try { problem(await post(admin, body, adminToken), 401); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("admin")]); }
  });

  it.each(["service", "audit"])("rolls back all effects when %s persistence fails", async fault => {
    const admin = await login("admin"), token = await csrf(admin), before = await db.snapshot(tables);
    const repository = fault === "service" ? establishmentsRepository : auditRepository;
    const method = fault === "service" ? "insertInitialService" : "insertEstablishmentOperation";
    const original = repository[method];
    const spy = vi.spyOn(repository, method).mockImplementationOnce(async (...args) => {
      await original(...args); throw new Error("Controlled failure after SQL insertion");
    });
    try { problem(await post(admin, creationBody(), token), 500); }
    finally { spy.mockRestore(); }
    expect(await db.snapshot(tables)).toEqual(before);
  });

  function patch(agent, id, body, token) {
    return agent.patch(`/api/v1/admin/establishments/${id}`).set("Origin", origin).set("X-CSRF-Token", token).send(body);
  }
  async function createForEdit(admin, token, overrides = {}) {
    return (await post(admin, { ...creationBody(), ...overrides }, token).expect(201)).body;
  }

  it("edits structural and operational fields while preserving services, account and history", async () => {
    const admin = await login("admin"), token = await csrf(admin), before = await createForEdit(admin, token);
    const account = (await db.owner.query("SELECT * FROM public.credit_accounts WHERE cac_est_id=$1", [before.id])).rows;
    const history = (await db.owner.query("SELECT * FROM public.operation_records WHERE orc_est_id=$1 ORDER BY orc_id", [before.id])).rows;
    const response = await patch(admin, before.id, { tradeName: marker + " editado", address: "Nueva dirección",
      openingHours: "Lunes a viernes", contactPhone: "+34 911 111 111", operationalNotices: "Aviso", description: null }, token)
      .expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ ...before, tradeName: marker + " editado", address: "Nueva dirección",
      openingHours: "Lunes a viernes", contactPhone: "+34 911 111 111", operationalNotices: "Aviso", description: null });
    expect((await admin.get(`/api/v1/admin/establishments/${before.id}`).expect(200)).body).toEqual(response.body);
    expect((await db.owner.query("SELECT * FROM public.credit_accounts WHERE cac_est_id=$1", [before.id])).rows).toEqual(account);
    const audits = (await db.owner.query("SELECT * FROM public.operation_records WHERE orc_est_id=$1 ORDER BY orc_id", [before.id])).rows;
    expect(audits).toHaveLength(2); expect(audits[0]).toEqual(history[0]);
    expect(audits[1]).toMatchObject({ orc_operation_type: "update", orc_origin: "human", orc_usr_responsible_id: users.get("admin"),
      orc_previous_values: { tradeName: before.tradeName, address: before.address, description: before.description, openingHours: null, operationalNotices: null },
      orc_new_values: { tradeName: response.body.tradeName, address: "Nueva dirección", description: null, openingHours: "Lunes a viernes", operationalNotices: "Aviso" } });
    expect(JSON.stringify(audits[1])).not.toContain("911 111 111");
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.credit_movements WHERE cmv_cac_id=$1", [account[0].cac_id])).rows[0].n).toBe(0);
  });

  it("validates the merged coordinates and supports partial changes and nullable inactive coordinates", async () => {
    const admin = await login("admin"), token = await csrf(admin), active = await createForEdit(admin, token);
    const changed = (await patch(admin, active.id, { latitude: 39.1234567 }, token).expect(200)).body;
    expect(changed).toMatchObject({ latitude: 39.123457, longitude: active.longitude });
    for (const input of [{ latitude: null }, { latitude: null, longitude: null }, { longitude: 181 }, { latitude: "39" }]) {
      problem(await patch(admin, active.id, input, token), 422);
    }
    const inactive = await createForEdit(admin, token, { tradeName: marker + " inactivo edición", active: false, latitude: null, longitude: null });
    problem(await patch(admin, inactive.id, { latitude: 10 }, token), 422);
    expect((await patch(admin, inactive.id, { latitude: 10, longitude: -5 }, token).expect(200)).body).toMatchObject({ latitude: 10, longitude: -5 });
    problem(await patch(admin, inactive.id, { longitude: null }, token), 422);
    expect((await patch(admin, inactive.id, { latitude: null, longitude: null, contactEmail: null }, token).expect(200)).body)
      .toMatchObject({ latitude: null, longitude: null, contactEmail: null, active: false });
  });

  it("rejects empty, forbidden and invalid fields and reports invalid or missing IDs", async () => {
    const admin = await login("admin"), token = await csrf(admin), current = await createForEdit(admin, token);
    const before = await db.snapshot(tables);
    for (const input of [{}, { id: "5" }, { active: false }, { services: [] }, { balance: 100 },
      { tradeName: null }, { address: " " }, { description: " " }, { contactEmail: "invalid" }, { contactPhone: "abc" }]) {
      problem(await patch(admin, current.id, input, token), 422);
    }
    for (const id of ["0", "01", "abc", "9223372036854775808", "%ZZ"]) problem(await patch(admin, id, { address: "x" }, token), 400);
    problem(await patch(admin, "9223372036854775806", { address: "x" }, token), 404);
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("enforces authentication, administrator role, active account, origin and CSRF for editing", async () => {
    const admin = await login("admin"), manager = await login("manager"), user = await login("user"), token = await csrf(admin);
    const id = fixtures.venues.full.est_id, input = { address: "Nueva" };
    problem(await patch(manager, id, input, await csrf(manager)), 403);
    problem(await patch(user, id, input, await csrf(user)), 403);
    problem(await admin.patch(`/api/v1/admin/establishments/${id}`).set("Origin", origin).send(input), 403);
    problem(await admin.patch(`/api/v1/admin/establishments/${id}`).set("Origin", "http://invalid.example").set("X-CSRF-Token", token).send(input), 403);
    const anonymous = request.agent(app); problem(await patch(anonymous, id, input, await csrf(anonymous)), 401);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("admin")]);
    try { problem(await patch(admin, id, input, token), 401); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("admin")]); }
  });

  it("rolls back the update and its audit together when audit insertion fails", async () => {
    const admin = await login("admin"), token = await csrf(admin), current = await createForEdit(admin, token);
    const before = await db.snapshot(tables), original = auditRepository.insertEstablishmentUpdate;
    const spy = vi.spyOn(auditRepository, "insertEstablishmentUpdate").mockImplementationOnce(async (...args) => {
      await original(...args); throw new Error("Controlled failure after audit insertion");
    });
    try { problem(await patch(admin, current.id, { tradeName: marker + " revertido", latitude: 41 }, token), 500); }
    finally { spy.mockRestore(); }
    expect(await db.snapshot(tables)).toEqual(before);
    expect((await admin.get(`/api/v1/admin/establishments/${current.id}`).expect(200)).body).toEqual(current);
  });

  function saveService(agent, establishmentId, data, token, serviceId = null) {
    const path = `/api/v1/admin/establishments/${establishmentId}/services`;
    return (serviceId === null ? agent.post(path) : agent.patch(`${path}/${serviceId}`))
      .set("Origin", origin).set("X-CSRF-Token", token).send(data);
  }

  it("creates repeated services with exact representations and a single audit per creation", async () => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token);
    const data = { typeId: fixtures.types.books.stp_id, name: "Repetido", available: false };
    const first = (await saveService(admin, venue.id, data, token).expect(201).expect("Cache-Control", "no-store")).body;
    const second = (await saveService(admin, venue.id, data, token).expect(201)).body;
    expect(first).toEqual({ id: expect.stringMatching(/^[1-9]\d*$/u), type: { id: data.typeId, name: fixtures.types.books.stp_name },
      name: "Repetido", description: null, available: false });
    expect(second).toEqual({ ...first, id: second.id }); expect(second.id).not.toBe(first.id);
    const detail = (await admin.get(`/api/v1/admin/establishments/${venue.id}`).expect(200)).body;
    expect(detail.services).toHaveLength(4); expect(detail.services).toContainEqual(first); expect(detail.services).toContainEqual(second);
    const audit = (await db.owner.query("SELECT orc_operation_type,orc_est_id,orc_usr_responsible_id,orc_new_values FROM public.operation_records WHERE orc_est_id=$1 ORDER BY orc_id", [venue.id])).rows;
    expect(audit).toHaveLength(3);
    expect(audit.slice(1)).toEqual([first, second].map(item => ({ orc_operation_type: "update", orc_est_id: venue.id,
      orc_usr_responsible_id: users.get("admin"), orc_new_values: { serviceId: item.id, typeId: data.typeId,
        name: data.name, description: null, available: false } })));
  });

  it("partially edits a service including its type and nullable fields without changing other services", async () => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token);
    const prior = venue.services[0];
    const changed = (await saveService(admin, venue.id, { typeId: fixtures.types.books.stp_id, name: null, description: null }, token, prior.id).expect(200)).body;
    expect(changed).toEqual({ ...prior, type: { id: fixtures.types.books.stp_id, name: fixtures.types.books.stp_name }, name: null, description: null });
    const detail = (await admin.get(`/api/v1/admin/establishments/${venue.id}`).expect(200)).body;
    expect(detail.services).toContainEqual(changed); expect(detail.services).toContainEqual(venue.services[1]);
    const audit = (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_est_id=$1 AND orc_operation_type='update'", [venue.id])).rows;
    expect(audit).toEqual([{ orc_previous_values: { serviceId: prior.id, typeId: prior.type.id, name: prior.name, description: prior.description },
      orc_new_values: { serviceId: prior.id, typeId: changed.type.id, name: null, description: null } }]);
    expect((await saveService(admin, venue.id, { available: false }, token, prior.id).expect(200)).body).toEqual({ ...changed, available: false });
    await saveService(admin, venue.id, { available: false }, token, prior.id).expect(200);
    const records = (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_est_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [venue.id])).rows;
    expect(records).toHaveLength(2);
    await saveService(admin, venue.id, { available: true }, token, prior.id).expect(200);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_est_id=$1 AND orc_operation_type='update'", [venue.id])).rows[0].n).toBe(3);
  });

  it("rejects invalid bodies, IDs, unknown types and services from another establishment without side effects", async () => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token), before = await db.snapshot(tables);
    const typeId = fixtures.types.coffee.stp_id, id = venue.services[0].id;
    for (const body of [{}, { typeId, available: null }, { typeId }, { typeId: "01", available: true },
      { typeId, available: true, id: "1" }, { typeId, available: true, description: " " }, { typeId: "9223372036854775806", available: true }]) {
      problem(await saveService(admin, venue.id, body, token), 422);
    }
    for (const body of [{}, { id: "1" }, { name: " " }, { available: null }, { typeId: "9223372036854775806" }]) {
      problem(await saveService(admin, venue.id, body, token, id), 422);
    }
    problem(await saveService(admin, venue.id, { name: "Otro" }, token, fixtures.services.books.esv_id), 404);
    problem(await saveService(admin, venue.id, { name: "Otro" }, token, "9223372036854775806"), 404);
    problem(await saveService(admin, "9223372036854775806", { typeId, available: true }, token), 404);
    problem(await saveService(admin, "01", { typeId, available: true }, token), 400);
    const invalid = await saveService(admin, venue.id, { name: "Otro" }, token, "01");
    problem(invalid, 400); expect(invalid.body.errors[0].field).toBe("serviceId");
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("requires active administrator, valid origin and CSRF for service creation and editing", async () => {
    const admin = await login("admin"), manager = await login("manager"), user = await login("user"), token = await csrf(admin);
    const venue = await createForEdit(admin, token), data = { typeId: fixtures.types.coffee.stp_id, available: true };
    for (const serviceId of [null, venue.services[0].id]) {
      const body = serviceId ? { available: true } : data;
      problem(await saveService(manager, venue.id, body, await csrf(manager), serviceId), 403);
      problem(await saveService(user, venue.id, body, await csrf(user), serviceId), 403);
      const anonymous = request.agent(app); problem(await saveService(anonymous, venue.id, body, await csrf(anonymous), serviceId), 401);
      const path = `/api/v1/admin/establishments/${venue.id}/services${serviceId ? `/${serviceId}` : ""}`;
      const method = serviceId ? "patch" : "post";
      problem(await admin[method](path).set("Origin", origin).send(body), 403);
      problem(await admin[method](path).set("Origin", "http://invalid.example").set("X-CSRF-Token", token).send(body), 403);
    }
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("admin")]);
    try { problem(await saveService(admin, venue.id, data, token), 401); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("admin")]); }
  });

  it.each(["create", "edit"])("rolls back service %s when audit persistence fails", async operation => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token), before = await db.snapshot(tables);
    const original = auditRepository.insertEstablishmentUpdate;
    const spy = vi.spyOn(auditRepository, "insertEstablishmentUpdate").mockImplementationOnce(async (...args) => {
      await original(...args); throw new Error("Controlled failure after audit insertion");
    });
    try {
      const data = operation === "create" ? { typeId: fixtures.types.books.stp_id, available: true } : { name: "Cambiado" };
      problem(await saveService(admin, venue.id, data, token, operation === "create" ? null : venue.services[0].id), 500);
    } finally { spy.mockRestore(); }
    expect(await db.snapshot(tables)).toEqual(before);
    expect((await admin.get(`/api/v1/admin/establishments/${venue.id}`).expect(200)).body).toEqual(venue);
  });

  const operationalPath = id => `/api/v1/establishments/${id}/operational-info`;
  const availabilityPath = (id, serviceId) => `/api/v1/establishments/${id}/services/${serviceId}/availability`;
  function operationalPatch(agent, path, body, token) {
    return agent.patch(path).set("Origin", origin).set("X-CSRF-Token", token).send(body);
  }

  it("returns exactly operational information and all ordered services to the assigned manager and administrator", async () => {
    const manager = await login("manager"), admin = await login("admin"), id = fixtures.venues.full.est_id;
    const response = await manager.get(operationalPath(id)).expect(200).expect("Cache-Control", "no-store");
    expect(Object.keys(response.body).sort()).toEqual(["tradeName", "openingHours", "contactPhone", "contactEmail", "operationalNotices", "services"].sort());
    expect(response.body).toMatchObject({ tradeName: fixtures.venues.full.est_trade_name, openingHours: fixtures.venues.full.est_opening_hours, contactPhone: fixtures.venues.full.est_contact_phone,
      contactEmail: fixtures.venues.full.est_contact_email, operationalNotices: fixtures.venues.full.est_operational_notices });
    expect(response.body.services.map(item => item.id)).toEqual([fixtures.services.barLow.esv_id, fixtures.services.barHigh.esv_id,
      fixtures.services.terrace.esv_id, fixtures.services.unnamed.esv_id, fixtures.services.books.esv_id]);
    expect(response.body.services.map(item => item.available)).toEqual([false, true, true, false, true]);
    expect((await admin.get(operationalPath(id)).expect(200)).body).toEqual(response.body);
    expect((await admin.get(operationalPath(fixtures.venues.inactive.est_id)).expect(200)).body).toMatchObject({ services: [], openingHours: null });
    problem(await admin.get(operationalPath("9223372036854775806")), 404);
    problem(await admin.get(operationalPath(id) + "?filter=x"), 400);
  });

  it("lets the assigned manager edit only operational fields with one audit and preserves omitted and structural values", async () => {
    const manager = await login("manager"), admin = await login("admin"), token = await csrf(manager), id = fixtures.venues.full.est_id;
    const before = (await admin.get(`/api/v1/admin/establishments/${id}`).expect(200)).body;
    const result = (await operationalPatch(manager, operationalPath(id), { openingHours: "Horario revisado", contactEmail: null }, token)
      .expect(200).expect("Cache-Control", "no-store")).body;
    expect(result).toEqual({ tradeName: before.tradeName, openingHours: "Horario revisado", contactPhone: before.contactPhone, contactEmail: null,
      operationalNotices: before.operationalNotices, services: before.services });
    const after = (await admin.get(`/api/v1/admin/establishments/${id}`).expect(200)).body;
    expect(after).toEqual({ ...before, openingHours: "Horario revisado", contactEmail: null });
    const audit = (await db.owner.query("SELECT orc_usr_responsible_id,orc_operation_type,orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_est_id=$1", [id])).rows;
    expect(audit).toEqual([{ orc_usr_responsible_id: users.get("manager"), orc_operation_type: "update",
      orc_previous_values: { openingHours: before.openingHours }, orc_new_values: { openingHours: "Horario revisado" } }]);
  });

  it("changes only availability and checks service ownership with one audit", async () => {
    const manager = await login("manager"), token = await csrf(manager), id = fixtures.venues.full.est_id;
    const before = (await manager.get(operationalPath(id)).expect(200)).body;
    const service = before.services.find(item => item.id === fixtures.services.barHigh.esv_id);
    const result = (await operationalPatch(manager, availabilityPath(id, service.id), { available: false }, token).expect(200).expect("Cache-Control", "no-store")).body;
    expect(result).toEqual({ ...service, available: false });
    const after = (await manager.get(operationalPath(id)).expect(200)).body;
    expect(after).toEqual({ ...before, services: before.services.map(item => item.id === service.id ? result : item) });
    const audits = (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_est_id=$1 AND orc_new_values->>'serviceId'=$2", [id, service.id])).rows;
    expect(audits).toEqual([{ orc_previous_values: { serviceId: service.id, available: true }, orc_new_values: { serviceId: service.id, available: false } }]);
    const admin = await login("admin"), adminToken = await csrf(admin);
    problem(await operationalPatch(admin, availabilityPath(id, fixtures.services.nulls.esv_id), { available: true }, adminToken), 404);
    problem(await operationalPatch(admin, availabilityPath(id, "9223372036854775806"), { available: true }, adminToken), 404);
  });

  it("restricts operational endpoints to the assigned active manager or an active general administrator", async () => {
    const manager = await login("manager"), unassigned = await login("unassigned"), user = await login("user"), admin = await login("admin");
    const id = fixtures.venues.full.est_id, other = fixtures.venues.empty.est_id, managerToken = await csrf(manager);
    for (const agent of [unassigned, user]) {
      problem(await agent.get(operationalPath(id)), 403);
      problem(await operationalPatch(agent, operationalPath(id), { openingHours: "x" }, await csrf(agent)), 403);
    }
    problem(await manager.get(operationalPath(other)), 403);
    problem(await operationalPatch(manager, operationalPath(other), { openingHours: "x" }, managerToken), 403);
    problem(await operationalPatch(manager, availabilityPath(other, fixtures.services.barHigh.esv_id), { available: true }, managerToken), 403);
    problem(await request(app).get(operationalPath(id)), 401);
    problem(await manager.patch(operationalPath(id)).set("Origin", origin).send({ openingHours: "x" }), 403);
    problem(await manager.patch(operationalPath(id)).set("Origin", "http://invalid.example").set("X-CSRF-Token", managerToken).send({ openingHours: "x" }), 403);
    const adminToken = await csrf(admin);
    await operationalPatch(admin, operationalPath(other), { operationalNotices: "Aviso global" }, adminToken).expect(200);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
    try { problem(await manager.get(operationalPath(id)), 401); problem(await operationalPatch(manager, operationalPath(id), { openingHours: "x" }, managerToken), 401); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]); }
  });

  it("rejects structural fields and invalid operational payloads without changes", async () => {
    const manager = await login("manager"), token = await csrf(manager), id = fixtures.venues.full.est_id;
    const before = await db.snapshot(tables);
    for (const body of [{}, { tradeName: "Prohibido" }, { address: "Prohibido" }, { active: false }, { services: [] },
      { openingHours: " " }, { contactPhone: "abc" }, { contactEmail: "invalid" }]) problem(await operationalPatch(manager, operationalPath(id), body, token), 422);
    const path = availabilityPath(id, fixtures.services.barHigh.esv_id);
    for (const body of [{}, { available: null }, { available: true, typeId: fixtures.types.books.stp_id }, { name: "x", available: true }]) {
      problem(await operationalPatch(manager, path, body, token), 422);
    }
    problem(await operationalPatch(manager, availabilityPath(id, "01"), { available: true }, token), 400);
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it.each(["information", "availability", "contact"])("rolls back operational %s changes and audit on audit failure", async operation => {
    const manager = await login("manager"), token = await csrf(manager), id = fixtures.venues.full.est_id, before = await db.snapshot(tables);
    const original = auditRepository.insertEstablishmentUpdate;
    const spy = vi.spyOn(auditRepository, "insertEstablishmentUpdate").mockImplementationOnce(async (...args) => {
      await original(...args); throw new Error("Controlled failure after audit insertion");
    });
    try {
      const path = operation === "availability" ? availabilityPath(id, fixtures.services.barHigh.esv_id) : operationalPath(id);
      const changes = operation === "contact" ? { contactEmail: "rollback@example.test" } : operation === "information" ? { openingHours: "Revertido" } : { available: true };
      problem(await operationalPatch(manager, path, changes, token), 500);
    } finally { spy.mockRestore(); }
    expect(await db.snapshot(tables)).toEqual(before);
  });

  function activate(agent, id, token) {
    return agent.post(`/api/v1/admin/establishments/${id}/activate`).set("Origin", origin).set("X-CSRF-Token", token);
  }

  it("reactivates an inactive establishment with coordinates, preserving services and account and recording one audit", async () => {
    const admin = await login("admin"), token = await csrf(admin);
    const venue = await createForEdit(admin, token, { active: false });
    const accounts = (await db.owner.query("SELECT * FROM public.credit_accounts WHERE cac_est_id=$1", [venue.id])).rows;
    await request(app).get(`/api/v1/establishments/${venue.id}`).expect(404);
    expect((await activate(admin, venue.id, token).expect(200).expect("Cache-Control", "no-store")).body).toEqual({ active: true });
    expect((await request(app).get(`/api/v1/establishments/${venue.id}`).expect(200)).body.id).toBe(venue.id);
    expect((await admin.get(`/api/v1/admin/establishments/${venue.id}`).expect(200)).body).toEqual({ ...venue, active: true });
    expect((await db.owner.query("SELECT * FROM public.credit_accounts WHERE cac_est_id=$1", [venue.id])).rows).toEqual(accounts);
    const records = (await db.owner.query("SELECT orc_operation_type,orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_est_id=$1 ORDER BY orc_id", [venue.id])).rows;
    expect(records).toHaveLength(2);
    expect(records[1]).toEqual({ orc_operation_type: "activate", orc_previous_values: { active: false }, orc_new_values: { active: true } });
    problem(await activate(admin, venue.id, token), 409);
  });

  it("rejects reactivation without coordinates, invalid input and insufficient permissions", async () => {
    const admin = await login("admin"), manager = await login("manager"), token = await csrf(admin), id = fixtures.venues.inactive.est_id;
    const before = await db.snapshot(tables);
    problem(await activate(admin, id, token), 409);
    problem(await activate(admin, "01", token), 400);
    problem(await activate(admin, "9223372036854775806", token), 404);
    problem(await activate(admin, id, token).send({ active: true }), 422);
    problem(await activate(manager, id, await csrf(manager)), 403);
    problem(await admin.post(`/api/v1/admin/establishments/${id}/activate`).set("Origin", origin), 403);
    const anonymous = request.agent(app); problem(await activate(anonymous, id, await csrf(anonymous)), 401);
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("rolls back reactivation if the mandatory audit fails", async () => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token, { active: false });
    const before = await db.snapshot(tables), original = auditRepository.insertEstablishmentActivation;
    const spy = vi.spyOn(auditRepository, "insertEstablishmentActivation").mockImplementationOnce(async (...args) => {
      await original(...args); throw new Error("Controlled failure after audit insertion");
    });
    try { problem(await activate(admin, venue.id, token), 500); }
    finally { spy.mockRestore(); }
    expect(await db.snapshot(tables)).toEqual(before);
  });

  function deactivate(agent, id, token) {
    return agent.post(`/api/v1/admin/establishments/${id}/deactivate`).set("Origin", origin).set("X-CSRF-Token", token);
  }

  async function addResource(type, venueId, timing = "future") {
    const start = timing === "future" ? "clock_timestamp()+interval '1 day'" : "clock_timestamp()-interval '2 hours'";
    const end = timing === "ended" ? "clock_timestamp()-interval '1 hour'" : timing === "ongoing" ? "clock_timestamp()+interval '1 hour'" : "clock_timestamp()+interval '2 days'";
    let row;
    if (type === "event") {
      row = (await db.owner.query(`INSERT INTO public.events
        (evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled,
         evt_capacity,evt_credit_cost,evt_registration_starts_at,evt_registration_ends_at)
        VALUES ($1,'Fixture','Fixture',${start},${end},'registered_users','published',false,5,0,
          ${start}-interval '3 days',${start}-interval '1 day') RETURNING evt_id AS id`, [venueId])).rows[0];
      resources.events.push(row.id);
    } else if (type === "ride") {
      const route = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status)
        VALUES ($1,'easy','linear','unpublished') RETURNING rte_id`, [marker])).rows[0].rte_id;
      resources.routes.push(route);
      row = (await db.owner.query(`INSERT INTO public.organized_rides
        (ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,
         ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
        VALUES ($1,$2,'Fixture','Fixture',${start},${end},5,0,${start}-interval '3 days',${start}-interval '1 day','published',false) RETURNING ord_id AS id`, [venueId, route])).rows[0];
      resources.rides.push(row.id);
    } else {
      row = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
        VALUES ($1,${start},${end},5,0,false) RETURNING pbl_id AS id`, [venueId])).rows[0];
      resources.blocks.push(row.id);
    }
    return row.id;
  }

  async function addReservation(type, resourceId, venueId, status = "confirmed") {
    const column = { event: "rsv_evt_id", ride: "rsv_ord_id", parking: "rsv_pbl_id" }[type];
    await db.owner.query(`INSERT INTO public.reservations(rsv_usr_id,${column},rsv_est_historical_id,rsv_confirmed_at,rsv_status,
      rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin) VALUES ($1,$2,$3,clock_timestamp()-interval '1 day',$4,0,
      CASE WHEN $4='cancelled' THEN clock_timestamp() ELSE NULL END,
      CASE WHEN $4='cancelled' THEN 'resource_cancellation' ELSE NULL END)`, [users.get("user"), resourceId, venueId, status]);
  }

  it.each(["event", "ride", "parking"].flatMap(type => ["future", "ongoing"].map(timing => [type, timing])))(
    "rejects deactivation with a confirmed %s reservation whose resource is %s", async (type, timing) => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token);
    const resourceId = await addResource(type, venue.id, timing);
    await addReservation(type, resourceId, venue.id);
    const before = await db.snapshot(tables);
    problem(await deactivate(admin, venue.id, token), 409);
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("deactivates and reactivates without changing cancelled or ended reservations, account or services", async () => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token);
    const cancelled = await addResource("event", venue.id), ended = await addResource("parking", venue.id, "ended");
    await addReservation("event", cancelled, venue.id, "cancelled"); await addReservation("parking", ended, venue.id);
    const account = (await db.owner.query("SELECT * FROM public.credit_accounts WHERE cac_est_id=$1", [venue.id])).rows;
    const reservations = (await db.owner.query("SELECT * FROM public.reservations WHERE rsv_est_historical_id=$1 ORDER BY rsv_id", [venue.id])).rows;
    expect((await deactivate(admin, venue.id, token).expect(200).expect("Cache-Control", "no-store")).body).toEqual({ active: false });
    await request(app).get(`/api/v1/establishments/${venue.id}`).expect(404);
    expect((await admin.get(`/api/v1/admin/establishments/${venue.id}`).expect(200)).body).toEqual({ ...venue, active: false });
    problem(await deactivate(admin, venue.id, token), 409);
    expect((await activate(admin, venue.id, token).expect(200)).body).toEqual({ active: true });
    await request(app).get(`/api/v1/establishments/${venue.id}`).expect(200);
    expect((await db.owner.query("SELECT * FROM public.credit_accounts WHERE cac_est_id=$1", [venue.id])).rows).toEqual(account);
    expect((await db.owner.query("SELECT * FROM public.reservations WHERE rsv_est_historical_id=$1 ORDER BY rsv_id", [venue.id])).rows).toEqual(reservations);
    const audit = (await db.owner.query("SELECT orc_operation_type FROM public.operation_records WHERE orc_est_id=$1 ORDER BY orc_id", [venue.id])).rows;
    expect(audit.map(item => item.orc_operation_type)).toEqual(["create", "deactivate", "activate"]);
  });

  it("rejects invalid requests and reverses deactivation when audit fails", async () => {
    const admin = await login("admin"), manager = await login("manager"), token = await csrf(admin), venue = await createForEdit(admin, token);
    const before = await db.snapshot(tables);
    problem(await deactivate(manager, venue.id, await csrf(manager)), 403);
    problem(await deactivate(admin, "01", token), 400);
    problem(await deactivate(admin, "9223372036854775806", token), 404);
    problem(await deactivate(admin, venue.id, token).send({ active: false }), 422);
    problem(await admin.post(`/api/v1/admin/establishments/${venue.id}/deactivate`).set("Origin", origin), 403);
    const original = auditRepository.insertEstablishmentDeactivation;
    const spy = vi.spyOn(auditRepository, "insertEstablishmentDeactivation").mockImplementationOnce(async (...args) => {
      await original(...args); throw new Error("Controlled failure after audit insertion");
    });
    try { problem(await deactivate(admin, venue.id, token), 500); } finally { spy.mockRestore(); }
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("serializes deactivation against a real concurrent parking confirmation", async () => {
    const admin = await login("admin"), user = await login("user"), token = await csrf(admin), userToken = await csrf(user);
    const venue = await createForEdit(admin, token), block = await addResource("parking", venue.id);
    await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id,cac_balance) VALUES ($1,0)", [users.get("user")]);
    let release, reached, signalAttempt;
    const hold = new Promise(resolve => { release = resolve; });
    const entered = new Promise(resolve => { reached = resolve; });
    const attempted = new Promise(resolve => { signalAttempt = resolve; });
    const original = reservationsRepository.insertParkingReservation;
    const spy = vi.spyOn(reservationsRepository, "insertParkingReservation").mockImplementationOnce(async (...args) => {
      const reservation = await original(...args); reached(); await hold; return reservation;
    });
    const lockOriginal = establishmentsRepository.lockEstablishment;
    const lockSpy = vi.spyOn(establishmentsRepository, "lockEstablishment").mockImplementationOnce(async (client, ...args) => {
      const pid = (await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      signalAttempt(pid); return lockOriginal(client, ...args);
    });
    let confirmation, deactivation;
    try {
      confirmation = user.post(`/api/v1/parking-blocks/${block}/reservations`).set("Origin", origin).set("X-CSRF-Token", userToken).then(response => response);
      await entered;
      deactivation = deactivate(admin, venue.id, token).then(response => response);
      const pid = await attempted;
      const deadline = Date.now() + 4000;
      let waiting = false;
      while (Date.now() < deadline && !waiting) {
        waiting = (await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting;
        if (!waiting) await new Promise(resolve => setTimeout(resolve, 20));
      }
      expect(waiting).toBe(true);
      release();
      expect((await confirmation).status).toBe(201);
      problem(await deactivation, 409);
      expect((await db.owner.query("SELECT est_active FROM public.establishments WHERE est_id=$1", [venue.id])).rows[0].est_active).toBe(true);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.reservations WHERE rsv_pbl_id=$1 AND rsv_status='confirmed'", [block])).rows[0].n).toBe(1);
      const other = await createForEdit(admin, token, { tradeName: marker + " sin reservas" });
      const otherBlock = await addResource("parking", other.id);
      await deactivate(admin, other.id, token).expect(200);
      problem(await user.post(`/api/v1/parking-blocks/${otherBlock}/reservations`).set("Origin", origin).set("X-CSRF-Token", userToken), 409);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.reservations WHERE rsv_pbl_id=$1", [otherBlock])).rows[0].n).toBe(0);
    } finally {
      release(); spy.mockRestore(); lockSpy.mockRestore();
      await Promise.allSettled([confirmation, deactivation].filter(Boolean));
    }
  }, 15000);
  it("audits effective operational changes without copying contact data or recording repetitions", async () => {
    const admin = await login("admin"), token = await csrf(admin), venue = await createForEdit(admin, token);
    const url = operationalPath(venue.id);
    const records = async () => (await db.owner.query("SELECT orc_previous_values,orc_new_values,orc_change_summary FROM public.operation_records WHERE orc_est_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [venue.id])).rows;
    const changes = { openingHours: "Audit hours" };
    await operationalPatch(admin, url, changes, token).expect(200);
    expect((await records())[0].orc_new_values).toEqual(changes);
    await operationalPatch(admin, url, changes, token).expect(200);
    expect(await records()).toHaveLength(1);
    await operationalPatch(admin, url, { contactEmail: "audit-contact@example.test" }, token).expect(200);
    expect(await records()).toHaveLength(2);
    expect((await records())[1]).toEqual({ orc_previous_values: null, orc_new_values: null,
      orc_change_summary: "Campos de contacto modificados: contactEmail" });
    await operationalPatch(admin, url, { contactEmail: "audit-contact@example.test" }, token).expect(200);
    expect(await records()).toHaveLength(2);
    await operationalPatch(admin, url, { contactPhone: "000000001" }, token).expect(200);
    expect((await records())[2]).toEqual({ orc_previous_values: null, orc_new_values: null,
      orc_change_summary: "Campos de contacto modificados: contactPhone" });
    await operationalPatch(admin, url, { contactPhone: "000000002", contactEmail: null }, token).expect(200);
    expect((await records())[3]).toEqual({ orc_previous_values: null, orc_new_values: null,
      orc_change_summary: "Campos de contacto modificados: contactPhone, contactEmail" });
    const mixed = { openingHours: "Other audit hours", contactPhone: "000000003" };
    await operationalPatch(admin, url, mixed, token).expect(200);
    expect((await records())[4]).toEqual({ orc_previous_values: changes,
      orc_new_values: { openingHours: mixed.openingHours }, orc_change_summary: "Campos de contacto modificados: contactPhone" });
    await operationalPatch(admin, url, mixed, token).expect(200); expect(await records()).toHaveLength(5);
    expect(JSON.stringify(await records())).not.toMatch(/audit-contact@example\.test|00000000[123]/u);
    const service = venue.services[0], availability = availabilityPath(venue.id, service.id);
    await operationalPatch(admin, availability, { available: !service.available }, token).expect(200);
    await operationalPatch(admin, availability, { available: !service.available }, token).expect(200);
    expect(await records()).toHaveLength(6);
    await operationalPatch(admin, availability, { available: service.available }, token).expect(200);
    expect(await records()).toHaveLength(7);
    const attribution = (await db.owner.query("SELECT orc_origin,orc_usr_responsible_id,orc_operation_type,orc_est_id FROM public.operation_records WHERE orc_est_id=$1 AND orc_operation_type='update'", [venue.id])).rows;
    expect(attribution).toEqual(Array.from({ length: 7 }, () => ({ orc_origin: "human", orc_usr_responsible_id: users.get("admin"), orc_operation_type: "update", orc_est_id: venue.id })));
  });
  it("audits route fields and points only when their persisted values change", async () => {
    const admin = await login("admin"), token = await csrf(admin);
    const created = await admin.post("/api/v1/admin/routes").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ name: marker + " audit", difficulty: "easy", routeType: "linear" }).expect(201);
    const id = created.body.id, url = `/api/v1/admin/routes/${id}`; resources.routes.push(id);
    const records = async () => (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_rte_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [id])).rows;
    const edit = data => admin.patch(url).set("Origin", origin).set("X-CSRF-Token", token).send(data);
    await edit({ shortDescription: "First", offroadPercentage: 10.001 }).expect(200);
    expect(await records()).toEqual([{ orc_previous_values: { shortDescription: null, offroadPercentage: null }, orc_new_values: { shortDescription: "First", offroadPercentage: 10.001 } }]);
    await edit({ shortDescription: "First", offroadPercentage: 10.001 }).expect(200);
    expect(await records()).toHaveLength(1);
    await edit({ shortDescription: "Second" }).expect(200);
    expect(await records()).toHaveLength(2);
    const put = points => admin.put(`/api/v1/routes/${id}/points`).set("Origin", origin).set("X-CSRF-Token", token).send({ points });
    await put([]).expect(200); expect(await records()).toHaveLength(2);
    const first = (await put([{ sortOrder: 2, role: "intermediate", latitude: 40, longitude: -3, establishmentId: null }]).expect(200)).body.items;
    expect(await records()).toHaveLength(3);
    const withoutName = { ...first[0] }; delete withoutName.name;
    await put([withoutName]).expect(200); expect(await records()).toHaveLength(3);
    await put([{ ...first[0], latitude: 41 }]).expect(200);
    expect((await records())[3]).toEqual({ orc_previous_values: { points: first }, orc_new_values: { points: [{ ...first[0], latitude: 41 }] } });
  });
  it("consults managed routes by origin and administrative scope", async () => {
    const originId = fixtures.venues.full.est_id, otherId = fixtures.venues.empty.est_id, routeIds = [];
    for (const [name, status, origin, responsible] of [["alfa", "unpublished", originId, originId], ["Alfa", "published", originId, null], ["otra", "unpublished", otherId, otherId]]) {
      const { rows } = await db.owner.query(`INSERT INTO public.routes
        (rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
        VALUES ($1,'medium','circular',$2,$3,$4) RETURNING rte_id`, [marker + name, status, origin, responsible]);
      resources.routes.push(rows[0].rte_id); routeIds.push(rows[0].rte_id);
    }
    for (const [order, role] of [[20, "arrival"], [10, "departure"]]) {
      await db.owner.query(`INSERT INTO public.route_points (rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude) VALUES ($1,$2,$3,40,-3)`, [routeIds[1], order, role]);
    }
    const manager = await login("manager"), admin = await login("admin"), ordinary = await login("user");
    const local = `/api/v1/establishments/${originId}/routes`;
    const result = await manager.get(local).expect(200).expect("Cache-Control", "no-store");
    expect(result.body.items.map(item => item.id)).toEqual(routeIds.slice(0, 2));
    expect(Object.keys(result.body.items[0])).toHaveLength(13);
    expect(result.body.items[1]).toMatchObject({ publicationStatus: "published", originEstablishmentId: originId, responsibleEstablishmentId: null });
    const detail = await manager.get(`${local}/${routeIds[1]}`).expect(200);
    expect(Object.keys(detail.body)).toHaveLength(15);
    expect(detail.body.points.map(point => point.sortOrder)).toEqual([10, 20]);
    expect(detail.body.points.every(point => Object.keys(point).length === 7)).toBe(true);
    await manager.get(`${local}/${routeIds[2]}`).expect(404);
    await manager.get(`/api/v1/establishments/${otherId}/routes`).expect(403);
    await manager.get("/api/v1/admin/routes").expect(403);
    await ordinary.get(local).expect(403);
    await request(app).get(local).expect(401);
    await admin.get(`/api/v1/admin/routes/${routeIds[2]}`).expect(200);
    const global = await admin.get("/api/v1/admin/routes").expect(200);
    expect(global.body.items.filter(item => routeIds.includes(item.id))).toHaveLength(3);
    await admin.get(`/api/v1/establishments/${fixtures.venues.tieA.est_id}/routes`).expect(200).expect(({ body }) => expect(body.items).toEqual([]));
    await admin.get("/api/v1/admin/routes?search=x").expect(400);
    await admin.get("/api/v1/admin/routes/invalid").expect(400);
    await admin.get("/api/v1/admin/routes/9223372036854775807").expect(404);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
    await manager.get(local).expect(401);
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]);
  });

  it("creates local and central routes atomically with strict authorization and validation", async () => {
    const local = `/api/v1/establishments/${fixtures.venues.full.est_id}/routes`, central = "/api/v1/admin/routes";
    const manager = await login("manager"), admin = await login("admin"), user = await login("user");
    const token = async agent => (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    const mt = await token(manager), at = await token(admin), ut = await token(user);
    const post = (agent, path, csrf, data, source = origin) => agent.post(path).set("Origin", source).set("X-CSRF-Token", csrf).send(data);
    const body = { name: marker + " Ruta", difficulty: "medium", routeType: "linear" };
    const created = await post(manager, local, mt, { ...body, approximateDistanceKm: 12.34, shortDescription: null }).expect(201).expect("Cache-Control", "no-store");
    resources.routes.push(created.body.id);
    expect(created.headers.location).toBe(`${local}/${created.body.id}`);
    expect(created.body).toMatchObject({ ...body, approximateDistanceKm: 12.34, shortDescription: null, fullDescription: null,
      publicationStatus: "unpublished", originEstablishmentId: fixtures.venues.full.est_id, responsibleEstablishmentId: fixtures.venues.full.est_id, hasGpx: false, points: [] });
    expect(Object.keys(created.body)).toHaveLength(15);
    const centralRoute = await post(admin, central, at, body).expect(201); resources.routes.push(centralRoute.body.id);
    expect(centralRoute.headers.location).toBe(`${central}/${centralRoute.body.id}`);
    expect(centralRoute.body).toMatchObject({ originEstablishmentId: null, responsibleEstablishmentId: null, publicationStatus: "unpublished", points: [] });
    expect((await db.owner.query("SELECT count(*)::int AS count FROM public.operation_records WHERE orc_rte_id=ANY($1::bigint[]) AND orc_operation_type='create'", [resources.routes.slice(-2)])).rows[0].count).toBe(2);
    await manager.get(`${local}/${created.body.id}`).expect(200); await admin.get(`${central}/${centralRoute.body.id}`).expect(200);
    await request(app).get(`/api/v1/routes/${created.body.id}`).expect(404);
    await post(admin, local, at, body).expect(403); await post(manager, central, mt, body).expect(403);
    await post(user, local, ut, body).expect(403);
    await post(manager, `/api/v1/establishments/${fixtures.venues.empty.est_id}/routes`, mt, body).expect(403);
    const anonymous = request.agent(app), anonymousToken = await token(anonymous);
    await post(anonymous, central, anonymousToken, body).expect(401);
    await manager.post(local).set("Origin", origin).send(body).expect(403);
    await post(manager, local, mt, body, "http://invalid.example").expect(403);
    for (const invalid of [{ ...body, points: [] }, { ...body, name: " " }, { ...body, difficulty: "hard" },
      { ...body, approximateDistanceKm: 1.234 }, { ...body, approximateDistanceKm: 1e-9 }, { ...body, estimatedDurationMinutes: 0 },
      { ...body, offroadPercentage: 101 }, { difficulty: "easy", routeType: "linear" }]) await post(manager, local, mt, invalid).expect(422);
    const before = await db.owner.query("SELECT count(*)::int AS count FROM public.routes WHERE rte_name=$1", [body.name]);
    const spy = vi.spyOn(auditRepository, "insertRouteCreation").mockRejectedValueOnce(new Error("audit failure"));
    try { await post(admin, central, at, body).expect(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT count(*)::int AS count FROM public.routes WHERE rte_name=$1", [body.name])).rows).toEqual(before.rows);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
    await post(manager, local, mt, body).expect(401);
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]);
  });

  it("edits managed routes and protects effective changes with unfinished confirmed rides", async () => {
    const venue = fixtures.venues.full.est_id, manager = await login("manager"), admin = await login("admin");
    const mt = await csrf(manager), at = await csrf(admin);
    const route = (await db.owner.query(`INSERT INTO public.routes
      (rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [marker + " editable", venue])).rows[0].rte_id;
    resources.routes.push(route);
    const local = `/api/v1/establishments/${venue}/routes/${route}`, central = `/api/v1/admin/routes/${route}`;
    const patch = (agent, path, token, body) => agent.patch(path).set("Origin", origin).set("X-CSRF-Token", token).send(body);
    const edited = await patch(manager, local, mt, { shortDescription: "Texto" }).expect(200);
    expect(edited.body).toMatchObject({ name: marker + " editable", shortDescription: "Texto", difficulty: "easy", responsibleEstablishmentId: venue });
    await patch(admin, central, at, { name: marker + " admin" }).expect(200).expect(({ body }) => expect(body.responsibleEstablishmentId).toBe(venue));
    await patch(manager, local, mt, {}).expect(422); await patch(manager, local, mt, { points: [] }).expect(422);
    await patch(manager, local, mt, { difficulty: null }).expect(422);
    await manager.patch(local).set("Origin", origin).send({ name: "x" }).expect(403);
    const ride = await addResource("ride", venue, "ongoing");
    await db.owner.query("UPDATE public.organized_rides SET ord_rte_id=$1 WHERE ord_id=$2", [route, ride]);
    await addReservation("ride", ride, venue);
    await patch(manager, local, mt, { fullDescription: "Permitida", difficulty: "easy" }).expect(200);
    await patch(manager, local, mt, { difficulty: "medium", name: "Rechazada" }).expect(409);
    await patch(admin, central, at, { geographicArea: "Madrid" }).expect(409);
    expect((await admin.get(central).expect(200)).body.name).toBe(marker + " admin");
    await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation' WHERE rsv_ord_id=$1", [ride]);
    await patch(admin, central, at, { geographicArea: "Madrid" }).expect(200);
    await db.owner.query("UPDATE public.reservations SET rsv_status='confirmed',rsv_cancelled_at=NULL,rsv_cancellation_origin=NULL WHERE rsv_ord_id=$1", [ride]);
    await db.owner.query("UPDATE public.organized_rides SET ord_expected_end_at=clock_timestamp()-interval '1 hour' WHERE ord_id=$1", [ride]);
    await patch(admin, central, at, { difficulty: "medium" }).expect(200);
    await patch(manager, `/api/v1/establishments/${fixtures.venues.empty.est_id}/routes/${route}`, mt, { name: "No" }).expect(403);
    await patch(admin, central, at, { publicationStatus: "published" }).expect(422);
    const before = (await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_rte_id=$1 AND orc_operation_type='update'", [route])).rows[0].n;
    const spy = vi.spyOn(auditRepository, "insertRouteUpdate").mockRejectedValueOnce(new Error("audit failure"));
    try { await patch(admin, central, at, { name: "Rollback" }).expect(500); } finally { spy.mockRestore(); }
    expect((await admin.get(central).expect(200)).body.name).toBe(marker + " admin");
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_rte_id=$1 AND orc_operation_type='update'", [route])).rows[0].n).toBe(before);
    await db.owner.query("UPDATE public.routes SET rte_est_responsible_id=NULL WHERE rte_id=$1", [route]);
    await manager.get(local).expect(200); await patch(manager, local, mt, { name: "No" }).expect(403);
  });

  it("replaces route points with stable identities, authorization and rollback", async () => {
    const venue = fixtures.venues.full.est_id, manager = await login("manager"), admin = await login("admin"), user = await login("user");
    const mt = await csrf(manager), at = await csrf(admin), ut = await csrf(user);
    const route = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','circular','unpublished',$2,$2) RETURNING rte_id`, [marker + " puntos", venue])).rows[0].rte_id;
    resources.routes.push(route);
    const url = `/api/v1/routes/${route}/points`;
    const put = (agent, token, points) => agent.put(url).set("Origin", origin).set("X-CSRF-Token", token).send({ points });
    const point = (sortOrder, role) => ({ sortOrder, role, name: null, latitude: 40, longitude: -3, establishmentId: null });
    const first = await put(manager, mt, [point(10,"departure"),point(20,"intermediate"),point(40,"arrival")]).expect(200);
    const [start, middle, end] = first.body.items; expect(Object.keys(start)).toHaveLength(7);
    const swapped = await put(admin, at, [{ ...start, sortOrder: 40, role: "arrival" }, { ...end, sortOrder: 10, role: "departure" }, point(30,"intermediate")]).expect(200);
    expect(swapped.body.items.map(item => item.sortOrder)).toEqual([10,30,40]);
    expect(swapped.body.items[0].id).toBe(end.id); expect(swapped.body.items[2].id).toBe(start.id);
    expect(swapped.body.items.some(item => item.id === middle.id)).toBe(false);
    await put(user, ut, []).expect(403); await manager.put(url).set("Origin", origin).send({ points: [] }).expect(403);
    await put(manager, mt, [point(1,"departure"),point(1,"arrival")]).expect(422);
    await put(manager, mt, [{ ...start, sortOrder: 1 }, { ...start, sortOrder: 2 }]).expect(422);
    await put(manager, mt, [{ ...start, id: "9223372036854775807" }]).expect(422);
    await put(manager, mt, [{ ...point(1,"departure"), establishmentId: "9223372036854775806" }]).expect(422);
    await put(manager, mt, [{ ...point(1,"departure"), latitude: 91 }]).expect(422);
    const spy = vi.spyOn(auditRepository, "insertRouteUpdate").mockRejectedValueOnce(new Error("audit failure"));
    try { await put(admin, at, []).expect(500); } finally { spy.mockRestore(); }
    expect((await manager.get(`/api/v1/establishments/${venue}/routes/${route}`).expect(200)).body.points).toEqual(swapped.body.items);
    const ride = await addResource("ride", venue, "ongoing");
    await db.owner.query("UPDATE public.organized_rides SET ord_rte_id=$1 WHERE ord_id=$2", [route, ride]);
    await put(admin, at, []).expect(422); await addReservation("ride", ride, venue);
    await put(manager, mt, swapped.body.items).expect(200);
    await put(admin, at, swapped.body.items.map(item => ({ ...item, latitude: 41 }))).expect(409);
    await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation' WHERE rsv_ord_id=$1", [ride]);
    await put(admin, at, swapped.body.items.map(item => ({ ...item, latitude: 41 }))).expect(200);
    let signalAttempt; const attempted = new Promise(resolve => { signalAttempt = resolve; });
    const originalLock = routesRepository.lockManagedRoute;
    const lockSpy = vi.spyOn(routesRepository, "lockManagedRoute").mockImplementationOnce(async (client, ...args) => {
      signalAttempt((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return originalLock(client, ...args);
    });
    let pending;
    try {
      await db.owner.query("BEGIN");
      await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_id=$1 FOR UPDATE", [route]);
      pending = put(admin, at, swapped.body.items.map(item => ({ ...item, latitude: 42 }))).then(response => response);
      const pid = await attempted, deadline = Date.now() + 4000; let waiting = false;
      while (!waiting && Date.now() < deadline) {
        waiting = (await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting;
        if (!waiting) await new Promise(resolve => setTimeout(resolve, 20));
      }
      expect(waiting).toBe(true);
      await db.owner.query("UPDATE public.reservations SET rsv_status='confirmed',rsv_cancelled_at=NULL,rsv_cancellation_origin=NULL WHERE rsv_ord_id=$1", [ride]);
      await db.owner.query("COMMIT");
      expect((await pending).status).toBe(409);
    } finally { await db.owner.query("ROLLBACK"); lockSpy.mockRestore(); if (pending) await pending; }
    await db.owner.query("UPDATE public.routes SET rte_est_responsible_id=NULL WHERE rte_id=$1", [route]);
    await put(manager, mt, swapped.body.items).expect(403);
  });

  it("publishes, transfers, withdraws and republishes routes with atomic audit", async () => {
    const venue = fixtures.venues.full.est_id, manager = await login("manager"), admin = await login("admin");
    const mt = await csrf(manager), at = await csrf(admin);
    const route = (await db.owner.query(`INSERT INTO public.routes
      (rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [marker + " publicación", venue])).rows[0].rte_id;
    resources.routes.push(route);
    const url = `/api/v1/admin/routes/${route}`, pointsUrl = `/api/v1/routes/${route}/points`;
    const action = (agent, path, token) => agent.post(path).set("Origin", origin).set("X-CSRF-Token", token);
    const points = [{ sortOrder: 7, role: "departure", latitude: 40, longitude: -3, establishmentId: null },
      { sortOrder: 90, role: "arrival", latitude: 40, longitude: -3, establishmentId: null }];
    await action(admin, url + "/publish", at).expect(409); await action(admin, url + "/withdraw", at).expect(409);
    await manager.put(pointsUrl).set("Origin", origin).set("X-CSRF-Token", mt).send({ points }).expect(200);
    const spy = vi.spyOn(auditRepository, "insertRoutePublication").mockRejectedValueOnce(new Error("audit failure"));
    try { await action(admin, url + "/publish", at).expect(500); } finally { spy.mockRestore(); }
    expect((await admin.get(url).expect(200)).body).toMatchObject({ publicationStatus: "unpublished", responsibleEstablishmentId: venue });
    const published = await action(admin, url + "/publish", at).expect(200).expect("Cache-Control", "no-store");
    expect(published.body).toMatchObject({ publicationStatus: "published", responsibleEstablishmentId: null, originEstablishmentId: venue });
    expect(published.body.points).toHaveLength(2); await request(app).get(`/api/v1/routes/${route}`).expect(200);
    await action(admin, url + "/publish", at).expect(409);
    await manager.put(pointsUrl).set("Origin", origin).set("X-CSRF-Token", mt).send({ points }).expect(403);
    await admin.put(pointsUrl).set("Origin", origin).set("X-CSRF-Token", at).send({ points: [points[0]] }).expect(422);
    const withdrawn = await action(admin, url + "/withdraw", at).expect(200);
    expect(withdrawn.body).toMatchObject({ publicationStatus: "withdrawn", responsibleEstablishmentId: null, originEstablishmentId: venue, points: published.body.points });
    await request(app).get(`/api/v1/routes/${route}`).expect(404); await action(admin, url + "/withdraw", at).expect(409);
    await action(admin, url + "/publish", at).expect(200).expect(({ body }) => expect(body.responsibleEstablishmentId).toBeNull());
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_rte_id=$1 AND orc_operation_type IN ('publish','withdraw')", [route])).rows[0].n).toBe(3);
    await action(manager, url + "/withdraw", mt).expect(403);
    await admin.post(url + "/withdraw").set("Origin", origin).expect(403);
    await admin.post(url + "/withdraw").set("Origin", "http://invalid.example").set("X-CSRF-Token", at).expect(403);
    await action(admin, url + "/withdraw", at).send({ x: 1 }).expect(422);
    await action(admin, "/api/v1/admin/routes/abc/publish", at).expect(400);
  });

  it("revalidates publication after waiting for a points replacement", async () => {
    const venue = fixtures.venues.full.est_id, manager = await login("manager"), admin = await login("admin");
    const mt = await csrf(manager), at = await csrf(admin);
    const route = (await db.owner.query(`INSERT INTO public.routes
      (rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [marker + " concurrencia", venue])).rows[0].rte_id;
    resources.routes.push(route);
    let release, reached, signalAttempt;
    const hold = new Promise(resolve => { release = resolve; }), entered = new Promise(resolve => { reached = resolve; });
    const attempted = new Promise(resolve => { signalAttempt = resolve; });
    const original = routesRepository.replaceRoutePoints, originalLock = routesRepository.lockManagedRoute;
    const pointSpy = vi.spyOn(routesRepository, "replaceRoutePoints").mockImplementationOnce(async (...args) => { await original(...args); reached(); await hold; });
    let lockCalls = 0;
    const lockSpy = vi.spyOn(routesRepository, "lockManagedRoute").mockImplementation(async (client, ...args) => {
      if (++lockCalls === 2) signalAttempt((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return originalLock(client, ...args);
    });
    let put, publish;
    try {
      const points = [{ sortOrder: 1, role: "departure", latitude: 40, longitude: -3, establishmentId: null },
        { sortOrder: 2, role: "arrival", latitude: 40, longitude: -3, establishmentId: null }];
      put = manager.put(`/api/v1/routes/${route}/points`).set("Origin", origin).set("X-CSRF-Token", mt).send({ points }).then(response => response);
      await entered;
      publish = admin.post(`/api/v1/admin/routes/${route}/publish`).set("Origin", origin).set("X-CSRF-Token", at).then(response => response);
      const pid = await attempted, deadline = Date.now() + 4000; let waiting = false;
      while (!waiting && Date.now() < deadline) {
        waiting = (await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting;
        if (!waiting) await new Promise(resolve => setTimeout(resolve, 20));
      }
      expect(waiting).toBe(true); release(); expect((await put).status).toBe(200); expect((await publish).status).toBe(200);
      const final = (await admin.get(`/api/v1/admin/routes/${route}`).expect(200)).body;
      expect(final.publicationStatus).toBe("published"); expect(final.points.map(point => point.role)).toEqual(["departure", "arrival"]);
    } finally { release(); pointSpy.mockRestore(); lockSpy.mockRestore(); await Promise.allSettled([put,publish].filter(Boolean)); }
  }, 15000);

  it("allows complete point edits after a confirmed ride has finished and publishes central routes", async () => {
    const admin = await login("admin"), at = await csrf(admin), venue = fixtures.venues.full.est_id;
    const ride = await addResource("ride", venue, "ended");
    const route = (await db.owner.query("SELECT ord_rte_id FROM public.organized_rides WHERE ord_id=$1", [ride])).rows[0].ord_rte_id;
    await addReservation("ride", ride, venue);
    const points = [{ sortOrder: -5, role: "departure", latitude: 40, longitude: -3, establishmentId: null },
      { sortOrder: 10, role: "arrival", latitude: 40, longitude: -3, establishmentId: null }];
    await admin.put(`/api/v1/routes/${route}/points`).set("Origin", origin).set("X-CSRF-Token", at).send({ points }).expect(200);
    const published = await admin.post(`/api/v1/admin/routes/${route}/publish`).set("Origin", origin).set("X-CSRF-Token", at).expect(200);
    expect(published.body).toMatchObject({ publicationStatus: "published", originEstablishmentId: null, responsibleEstablishmentId: null });
    await admin.put(`/api/v1/routes/${route}/points`).set("Origin", origin).set("X-CSRF-Token", at).send({ points: [points[0]] }).expect(422);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_ord_id=$1", [ride])).rows[0].rsv_status).toBe("confirmed");
  });

});
