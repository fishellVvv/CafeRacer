import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";
import * as parkingRepository from "../src/modules/parking/parking.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";
import { toParkingBlock } from "../src/modules/parking/parking.mapper.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I05.1 / R09F01–F04 / CU-13, CU-20 / API-B08 with real PostgreSQL", () => {
  let db, restore, pool, store, app;
  const users = new Map(), venues = [], sessions = new Set();
  const marker = "parking-" + randomUUID(), origin = "http://localhost:5173", password = "contraseña ficticia aparcamiento 🔑";
  const email = label => `${marker}-${label}@example.test`;
  const base = (id = venues[0]) => `/api/v1/establishments/${id}/parking-blocks`;
  const availability = (date, id = venues[0]) => `/api/v1/establishments/${id}/parking-availability?date=${date}`;
  const body = { startsAt: "2030-06-01T10:00:00+02:00", endsAt: "2030-06-01T11:00:00+02:00", capacity: 2, creditCost: 0 };
  const tables = ["parking_blocks", "reservations", "credit_accounts", "credit_movements", "operation_records"];

  async function login(label = "manager") {
    const agent = request.agent(app), csrf = await agent.get("/api/v1/auth/csrf").expect(200);
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", csrf.body.csrfToken)
      .send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  const write = (context, endpoint = base(), data = body, method = "post") => context.agent[method](endpoint)
    .set("Origin", origin).set("X-CSRF-Token", context.token).type("json").send(JSON.stringify(data));
  function problem(response) {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ status: response.status, type: "about:blank" });
    expect(JSON.stringify(response.body)).not.toMatch(/SELECT |INSERT |pbl_no_active_overlap|password_hash/u);
  }
  async function clearBlocks() {
    const ids = (await db.owner.query("SELECT pbl_id FROM public.parking_blocks WHERE pbl_est_id=ANY($1::bigint[])", [venues])).rows.map(row => row.pbl_id);
    await db.owner.query("DELETE FROM public.operation_records WHERE orc_pbl_id=ANY($1::bigint[])", [ids]);
    await db.owner.query("DELETE FROM public.reservations WHERE rsv_pbl_id=ANY($1::bigint[])", [ids]);
    await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [ids]);
  }
  async function seed(startsAt, endsAt, { establishmentId = venues[0], capacity = 2, cancelled = false } = {}) {
    return (await db.owner.query(`INSERT INTO public.parking_blocks
      (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,$2,$3,$4,0,$5) RETURNING pbl_id`, [establishmentId, startsAt, endsAt, capacity, cancelled])).rows[0].pbl_id;
  }
  async function reserve(blockId, label, cancelled = false) {
    // Persisted fixtures only: no reservation confirmation/cancellation service is implemented here.
    await db.owner.query(`INSERT INTO public.reservations
      (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,
       rsv_cancelled_at,rsv_cancellation_origin)
      VALUES ($1,$2,$3,'2026-01-01T00:00:00Z',$4,0,
        CASE WHEN $4='cancelled' THEN '2026-01-02T00:00:00Z'::timestamptz END,
        CASE WHEN $4='cancelled' THEN 'resource_cancellation' END)`,
    [users.get(label), blockId, venues[0], cancelled ? "cancelled" : "confirmed"]);
  }
  async function waitForLock(pid) {
    const deadline = performance.now() + 3000;
    while (performance.now() < deadline) {
      if ((await db.application.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const active of [true, true, false]) venues.push((await db.owner.query(`INSERT INTO public.establishments
      (est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',$2,40,-3) RETURNING est_id`, [marker, active])).rows[0].est_id);
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "ordinary"]) users.set(label,
      await usersRepository.insertUser(db.owner, { name: "Prueba", lastName: "Aparcamiento", phone: "+34 000", email: email(label) }, hash));
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query(`UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1
      WHERE usr_id=$2`, [venues[0], users.get("manager")]);
  });
  beforeEach(async () => {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
    await clearBlocks(); await db.clearRequestLimits({ emails: [...users.keys()].map(email) });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK"); await clearBlocks();
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [venues]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it("creates directly, lists and edits in the authorized context with exactly nine fields and one audit per mutation", async () => {
    const manager = await login(), ordinary = await login("ordinary"), admin = await login("admin");
    expect((await manager.agent.get(base()).expect(200)).body).toEqual({ items: [] });
    const result = await write(manager).expect(201).expect("Cache-Control", "no-store"), block = result.body;
    expect(block).toEqual({ id: expect.any(String), establishmentId: venues[0], startsAt: "2030-06-01T08:00:00.000Z",
      endsAt: "2030-06-01T09:00:00.000Z", capacity: 2, creditCost: 0, availablePlaces: 2, cancelled: false, acceptingReservations: true });
    expect(result.headers.location).toBe(base() + "/" + block.id);
    expect((await ordinary.agent.get(availability("2030-06-01")).expect(200)).body).toEqual({ items: [block] });
    expect((await manager.agent.get(result.headers.location).expect(200)).body).toEqual(block);
    const edited = await write(manager, result.headers.location, { capacity: 3, creditCost: 10 }, "patch").expect(200);
    expect(edited.body).toEqual({ ...block, capacity: 3, availablePlaces: 3, creditCost: 10 });
    const later = await write(admin, base(), { ...body, startsAt: body.endsAt, endsAt: "2030-06-01T12:00:00+02:00" }).expect(201);
    expect((await manager.agent.get(base()).expect(200)).body.items.map(item => item.id)).toEqual([later.body.id, block.id]);
    expect((await ordinary.agent.get(availability("2030-06-01")).expect(200)).body.items.map(item => item.id)).toEqual([block.id, later.body.id]);
    const audit = (await db.owner.query("SELECT * FROM public.operation_records ORDER BY orc_id")).rows;
    expect(audit.map(row => row.orc_operation_type)).toEqual(["create", "update", "create"]);
    expect(audit[1]).toMatchObject({ orc_usr_responsible_id: users.get("manager"), orc_pbl_id: block.id,
      orc_previous_values: { capacity: 2, creditCost: 0 }, orc_new_values: { capacity: 3, creditCost: 10 } });
    expect((await db.snapshot()).data.reservations.count).toBe(0);
    expect((await db.snapshot()).data.credit_movements.count).toBe(0);
    const past = await write(manager, base(), { ...body, startsAt: "2026-01-01T08:00:00Z", endsAt: "2026-01-01T09:00:00Z" }).expect(201);
    expect(past.body.acceptingReservations).toBe(false);
  });

  it("does not audit identical persisted blocks, but retains subsequent microsecond changes", async () => {
    const manager = await login(), created = await write(manager).expect(201), url = created.headers.location;
    const records = async () => (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_pbl_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [created.body.id])).rows;
    const changes = { capacity: 3, startsAt: "2030-06-01T08:00:00Z" };
    await write(manager, url, changes, "patch").expect(200);
    expect(await records()).toEqual([{ orc_previous_values: { capacity: 2 }, orc_new_values: { capacity: 3 } }]);
    await write(manager, url, changes, "patch").expect(200);
    expect(await records()).toHaveLength(1);
    const precise = { startsAt: "2030-06-01T08:00:00.000001Z" };
    await write(manager, url, precise, "patch").expect(200);
    await write(manager, url, precise, "patch").expect(200);
    expect((await records())[1].orc_new_values).toEqual(precise);
    expect(await records()).toHaveLength(2);
  });
  it.each(["manager", "admin"])("keeps ended blocks read-only for %s at and after the end", async role => {
    const actor = await login(role), created = await write(actor).expect(201), endpoint = created.headers.location;
    const end = created.body.endsAt, before = "2030-06-01T08:59:59.999Z", after = "2030-06-01T09:00:00.001Z";
    const original = parkingRepository.parkingBeforeEnd;
    let instant = before;
    const spy = vi.spyOn(parkingRepository, "parkingBeforeEnd").mockImplementation(async (client, ...args) => {
      const query = client.query.bind(client);
      client.query = (sql, params) => query(typeof sql === "string" ? sql.replace("clock_timestamp()", `'${instant}'::timestamptz`) : sql, params);
      try { return await original(client, ...args); } finally { client.query = query; }
    });
    const update = parkingRepository.updateParkingBlock;
    const updateSpy = vi.spyOn(parkingRepository, "updateParkingBlock").mockImplementation(async (client, ...args) => {
      const query = client.query.bind(client);
      client.query = (sql, params) => query(typeof sql === "string" ? sql.replace("clock_timestamp()", `'${instant}'::timestamptz`) : sql, params);
      try { return await update(client, ...args); } finally { client.query = query; }
    });
    try {
      await write(actor, endpoint, { capacity: 3 }, "patch").expect(200);
      const snapshot = await db.snapshot(tables);
      for (instant of [end, after]) {
        problem(await write(actor, endpoint, { capacity: 4 }, "patch").expect(409));
        expect((await actor.agent.get(endpoint).expect(200)).body.capacity).toBe(3);
        expect(await db.snapshot(tables)).toEqual(snapshot);
      }
    } finally { spy.mockRestore(); updateSpy.mockRestore(); }
  });
  it("rejects an edit if the end is reached after the first time check", async () => {
    const actor = await login(), created = await write(actor).expect(201), end = created.body.endsAt;
    const original = parkingRepository.updateParkingBlock;
    const beforeSpy = vi.spyOn(parkingRepository, "parkingBeforeEnd").mockResolvedValue(true);
    const spy = vi.spyOn(parkingRepository, "updateParkingBlock").mockImplementation(async (client, ...args) => {
      const query = client.query.bind(client);
      client.query = (sql, params) => query(typeof sql === "string" ? sql.replace("clock_timestamp()", `'${end}'::timestamptz`) : sql, params);
      try { return await original(client, ...args); } finally { client.query = query; }
    });
    try {
      const snapshot = await db.snapshot(tables);
      problem(await write(actor, created.headers.location, { capacity: 3 }, "patch").expect(409));
      expect(await db.snapshot(tables)).toEqual(snapshot);
    } finally { spy.mockRestore(); beforeSpy.mockRestore(); }
  });
  it("uses Madrid start dates across midnight and both DST transitions, including all states without side effects", async () => {
    const context = await login("ordinary"), manager = await login();
    const springBefore = await seed("2026-03-28T22:59:59Z", "2026-03-28T23:00:00Z");
    const springFirst = await seed("2026-03-28T23:00:00Z", "2026-03-29T00:00:00Z");
    const springLast = await seed("2026-03-29T21:59:59Z", "2026-03-29T22:30:00Z");
    await seed("2026-03-29T22:30:00Z", "2026-03-29T23:00:00Z");
    const fallFirst = await seed("2026-10-24T22:00:00Z", "2026-10-24T23:00:00Z");
    const repeatedA = await seed("2026-10-25T02:15:00+02:00", "2026-10-25T02:30:00+02:00");
    const repeatedB = await seed("2026-10-25T02:15:00+01:00", "2026-10-25T02:30:00+01:00");
    const fallLast = await seed("2026-10-25T22:59:59Z", "2026-10-25T23:01:00Z");
    const cancelled = await seed("2026-10-25T10:00:00Z", "2026-10-25T11:00:00Z", { cancelled: true });
    const full = await seed("2030-06-01T08:00:00Z", "2030-06-01T09:00:00Z", { capacity: 1 });
    await reserve(full, "ordinary"); await reserve(full, "manager", true);
    const before = await db.snapshot(tables);
    for (const [date, ids] of [["2026-03-29", [springFirst, springLast]], ["2026-03-28", [springBefore]],
      ["2026-10-25", [fallFirst, repeatedA, repeatedB, fallLast]], ["2026-10-26", []]]) {
      const response = await context.agent.get(availability(date)).expect(200).expect("Cache-Control", "no-store");
      expect(response.body.items.map(item => item.id)).toEqual(ids);
      expect(response.body.items.every(item => !item.acceptingReservations && !item.cancelled)).toBe(true);
    }
    const response = await context.agent.get(availability("2030-06-01")).expect(200);
    expect(response.body.items[0]).toMatchObject({ availablePlaces: 0, acceptingReservations: false });
    expect((await manager.agent.get(base() + "/" + cancelled).expect(200)).body).toMatchObject({ cancelled: true, availablePlaces: 2, acceptingReservations: false });
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("enforces strict date, path and JSON contracts, including partial intervals and submillisecond precision", async () => {
    const manager = await login();
    const root = availability("2030-06-01").split("?")[0];
    for (const query of ["", "?date=0000-01-01", "?date=2026-02-30", "?date=2026-2-03", "?date=2026-01-01&date=2026-01-02", "?date=2026-01-01&x=1"]) {
      problem(await manager.agent.get(root + query).expect(400));
    }
    for (const data of [null, [], {}, { ...body, capacity: "2" }, { ...body, capacity: 0 }, { ...body, capacity: 1.5 },
      { ...body, capacity: 2147483648 }, { ...body, creditCost: -1 }, { ...body, creditCost: null },
      { ...body, startsAt: "0000-01-01T10:00:00Z" }, { ...body, startsAt: "2026-02-30T10:00:00Z" }, { ...body, startsAt: "2030-06-01T10:00:00" },
      { ...body, startsAt: "2030-06-01T10:00Z" }, { ...body, endsAt: body.startsAt },
      { ...body, establishmentId: venues[0] }, { ...body, cancelled: true }]) problem(await write(manager, base(), data).expect(422));
    for (const id of ["0", "01", "9223372036854775808", "%XX"]) problem(await manager.agent.get(base(id)).expect(400));
    problem(await manager.agent.get(base() + "?date=2030-06-01").expect(400));
    problem(await manager.agent.post(base()).set("Origin", origin).set("X-CSRF-Token", manager.token).type("text").send("body").expect(415));
    problem(await manager.agent.post(base()).set("Origin", origin).set("X-CSRF-Token", manager.token).type("json").send("{").expect(400));
    const micro = { ...body, startsAt: "2030-01-01T00:00:00.000001Z", endsAt: "2030-01-01T00:00:00.000002Z" };
    const created = await write(manager, base(), micro).expect(201), endpoint = base() + "/" + created.body.id;
    expect(created.body.startsAt).toBe(micro.startsAt); expect(created.body.endsAt).toBe(micro.endsAt);
    for (const patch of [{}, { capacity: null }, { id: created.body.id }, { availablePlaces: 1 }, { endsAt: micro.startsAt }, { establishmentId: "0" }]) {
      problem(await write(manager, endpoint, patch, "patch").expect(422));
    }
    problem(await write(manager, endpoint, { endsAt: "2029-01-01T00:00:00Z" }, "patch").expect(422));
  });

  it("checks active sessions, ownership, administrator scope and CSRF, including inactive establishment management", async () => {
    const manager = await login(), ordinary = await login("ordinary"), admin = await login("admin"), anonymous = request.agent(app);
    problem(await anonymous.get(availability("2030-06-01")).expect(401));
    problem(await ordinary.agent.get(base()).expect(403));
    problem(await write(ordinary).expect(403));
    problem(await manager.agent.get(base(venues[1])).expect(403));
    problem(await write(manager, base(venues[1])).expect(403));
    problem(await manager.agent.post(base()).set("Origin", origin).send(body).expect(403));
    problem(await manager.agent.post(base()).set("Origin", "https://foreign.test").set("X-CSRF-Token", manager.token).send(body).expect(403));
    const foreign = await write(admin, base(venues[1])).expect(201);
    problem(await manager.agent.get(base() + "/" + foreign.body.id).expect(404));
    problem(await write(manager, base() + "/" + foreign.body.id, { capacity: 3 }, "patch").expect(404));
    problem(await admin.agent.get(base("9223372036854775807")).expect(404));
    problem(await ordinary.agent.get(availability("2030-06-01", venues[2])).expect(404));
    const inactive = await write(admin, base(venues[2])).expect(201);
    expect(inactive.body.acceptingReservations).toBe(false);
    expect((await admin.agent.get(base(venues[2])).expect(200)).body.items).toEqual([inactive.body]);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("ordinary")]);
    try { problem(await ordinary.agent.get(availability("2030-06-01")).expect(403)); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("ordinary")]); }
  });

  it("rejects overlap on create, edit and reassignment, permits adjacent/different establishments and reuses cancelled intervals", async () => {
    const manager = await login(), admin = await login("admin");
    const first = await write(manager).expect(201);
    problem(await write(manager).expect(409));
    problem(await write(manager, base(), { ...body, startsAt: "2030-06-01T10:30:00+02:00" }).expect(409));
    const next = await write(manager, base(), { ...body, startsAt: body.endsAt, endsAt: "2030-06-01T12:00:00+02:00" }).expect(201);
    const before = await db.snapshot(tables);
    problem(await write(manager, base() + "/" + next.body.id, { startsAt: body.startsAt }, "patch").expect(409));
    const foreign = await write(admin, base(venues[1])).expect(201);
    problem(await write(admin, base() + "/" + first.body.id, { establishmentId: venues[1] }, "patch").expect(409));
    expect((await db.snapshot(tables)).data.parking_blocks.count).toBe(before.data.parking_blocks.count + 1);
    const cancelled = await seed("2030-07-01T08:00:00Z", "2030-07-01T09:00:00Z", { cancelled: true });
    await write(manager, base(), { ...body, startsAt: "2030-07-01T08:00:00Z", endsAt: "2030-07-01T09:00:00Z" }).expect(201);
    problem(await write(manager, base() + "/" + cancelled, { capacity: 3 }, "patch").expect(409));
    expect((await admin.agent.get(base(venues[1]) + "/" + foreign.body.id).expect(200)).body).toEqual(foreign.body);
  });

  it("protects confirmed reservations, allows capacity at their count and preserves cancelled historical references on administrator reassignment", async () => {
    const manager = await login(), admin = await login("admin"), created = await write(manager).expect(201);
    const endpoint = base() + "/" + created.body.id;
    await reserve(created.body.id, "ordinary"); await reserve(created.body.id, "manager");
    const before = await db.snapshot(tables);
    for (const patch of [{ capacity: 1 }, { creditCost: 10 }, { startsAt: "2030-06-01T07:00:00Z" },
      { endsAt: "2030-06-01T10:00:00Z" }, { establishmentId: venues[1] }]) {
      problem(await write(admin, endpoint, patch, "patch").expect(409));
    }
    expect(await db.snapshot(tables)).toEqual(before);
    await write(manager, endpoint, { capacity: 3 }, "patch").expect(200);
    expect((await write(manager, endpoint, { capacity: 2, startsAt: "2030-06-01T08:00:00Z" }, "patch").expect(200)).body.availablePlaces).toBe(0);
    problem(await write(manager, endpoint, { establishmentId: venues[0] }, "patch").expect(403));
    problem(await write(admin, endpoint, { establishmentId: "9223372036854775807" }, "patch").expect(422));
    // Isolated persisted history fixture; this does not exercise a cancellation workflow.
    await db.owner.query(`UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),
      rsv_cancellation_origin='resource_cancellation' WHERE rsv_pbl_id=$1`, [created.body.id]);
    const history = (await db.owner.query("SELECT * FROM public.reservations ORDER BY rsv_id")).rows;
    const moved = await write(admin, endpoint, { establishmentId: venues[1], creditCost: 20 }, "patch").expect(200);
    expect(moved.body).toMatchObject({ establishmentId: venues[1], availablePlaces: 2, creditCost: 20 });
    problem(await manager.agent.get(endpoint).expect(404));
    expect((await db.owner.query("SELECT * FROM public.reservations ORDER BY rsv_id")).rows).toEqual(history);
    expect((await admin.agent.get(base(venues[1]) + "/" + created.body.id).expect(200)).body).toEqual(moved.body);
  });

  it.each(["create", "update"])("rolls back the complete %s when required audit insertion fails", async operation => {
    const manager = await login(), created = operation === "update" ? await write(manager).expect(201) : null;
    const before = await db.snapshot(tables), insert = auditRepository.insertParkingOperation;
    vi.spyOn(auditRepository, "insertParkingOperation").mockImplementationOnce(async (...args) => {
      await insert(...args); throw new Error("Controlled failure after real audit insertion");
    });
    problem(await write(manager, created ? base() + "/" + created.body.id : base(), created ? { capacity: 5 } : body,
      created ? "patch" : "post").expect(500));
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("lets the GiST exclusion arbitrate truly concurrent creations on independent connections", async () => {
    const manager = await login(), admin = await login("admin");
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = parkingRepository.insertParkingBlock; let calls = 0;
    vi.spyOn(parkingRepository, "insertParkingBlock").mockImplementation(async (...args) => {
      const index = calls++;
      if (index === 1) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      const id = await insert(...args);
      if (index === 0) { held.resolve(); await release.promise; }
      return id;
    });
    const one = write(manager).then(response => response); let two;
    try { await held.promise; two = write(admin).then(response => response); await waitForLock(await waiting.promise); }
    finally { release.resolve(); }
    expect((await one).status).toBe(201); problem(await two); expect((await two).status).toBe(409);
    expect((await db.snapshot()).data.parking_blocks.count).toBe(1);
    expect((await db.snapshot()).data.operation_records.count).toBe(1);
  });

  it("recounts confirmations after waiting for the resource lock before reducing capacity", async () => {
    const manager = await login(), created = await write(manager).expect(201), waiting = Promise.withResolvers();
    const lock = parkingRepository.lockParkingBlock;
    vi.spyOn(parkingRepository, "lockParkingBlock").mockImplementation(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    await db.owner.query("BEGIN");
    await db.owner.query("SELECT pbl_id FROM public.parking_blocks WHERE pbl_id=$1 FOR UPDATE", [created.body.id]);
    const editing = write(manager, base() + "/" + created.body.id, { capacity: 1 }, "patch").then(response => response);
    try {
      await waitForLock(await waiting.promise);
      // The actor is already locked by the edit. Use other holders so their FK locks
      // respect user-before-resource coordination rather than creating an artificial cycle.
      await reserve(created.body.id, "ordinary"); await reserve(created.body.id, "admin");
      await db.owner.query("COMMIT");
    } finally { await db.owner.query("ROLLBACK"); }
    problem(await editing); expect((await editing).status).toBe(409);
    expect((await manager.agent.get(base() + "/" + created.body.id).expect(200)).body).toMatchObject({ capacity: 2, availablePlaces: 0 });
  });

  it("revalidates the actor after lock waits when administrative permissions have been revoked", async () => {
    const manager = await login(), waiting = Promise.withResolvers(), lock = usersRepository.lockAdministrationUsers;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    await db.owner.query("BEGIN");
    await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [users.get("manager")]);
    const creating = write(manager).then(response => response);
    try {
      await waitForLock(await waiting.promise);
      await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL,usr_est_managed_id=NULL WHERE usr_id=$1", [users.get("manager")]);
      await db.owner.query("COMMIT");
      problem(await creating); expect((await creating).status).toBe(401);
      expect((await db.snapshot()).data.parking_blocks.count).toBe(0);
    } finally {
      await db.owner.query("ROLLBACK");
      await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [venues[0], users.get("manager")]);
    }
  });

  it("does not accept new reservations once the start instant has been reached", async () => {
    await db.owner.query("BEGIN");
    try {
      // now() is constant in this transaction, while the production predicate uses clock_timestamp().
      const id = (await db.owner.query(`INSERT INTO public.parking_blocks
        (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
        VALUES ($1,now(),now()+interval '1 hour',1,0,false) RETURNING pbl_id`, [venues[0]])).rows[0].pbl_id;
      expect(toParkingBlock(await parkingRepository.findParkingBlock(venues[0], id, db.owner)).acceptingReservations).toBe(false);
    } finally { await db.owner.query("ROLLBACK"); }
  });
});
