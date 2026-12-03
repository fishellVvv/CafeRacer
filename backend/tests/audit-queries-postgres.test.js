import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-277–282 / R12F03 / CU-29 audit queries", () => {
  let db, restore, pool, store, app, hash;
  const marker = `audit-read-${randomUUID()}`, origin = "http://localhost:5173", password = "fictional audit test password";
  const root = "/api/v1/admin/operation-records", users = {}, resources = {}, sessions = new Set();
  const authorId = "9007199254740993", subjectId = "9223372036854775807";
  const bigintRecordId = "9007199254740993", maximumRecordId = "9223372036854775807";
  const recordIds = [...Array.from({ length: 23 }, (_, i) => String(100 + i)), bigintRecordId, maximumRecordId,
    ...Array.from({ length: 8 }, (_, i) => String(202 + i)), "230", "231", "232", "233", "234"];
  const actor = { id: authorId, name: "Autor actual", lastName: "Prueba 李" };
  const previousValues = { name: "Anterior", geographicArea: null,
    points: [{ id: "51", sortOrder: 4, role: "departure", name: null, latitude: 40, longitude: -3, establishmentId: null }] };
  const newValues = { name: "Nueva", images: [{ fileId: "61", isPrimary: false, sortOrder: 7 }] };
  let expected;
  const email = label => `${marker}-${label}@example.test`;
  async function login(label = "admin") {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: email(label), password }).expect(200);
    return agent;
  }
  function problem(response, status) {
    expect(response.status).toBe(status);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status });
    expect(JSON.stringify(response.body)).not.toMatch(/SELECT |INSERT |orc_|password|stack/iu);
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    hash = await hashPassword(password);
    for (const label of ["admin", "manager", "registered", "author", "subject"]) {
      users[label] = (await db.owner.query(`INSERT INTO public.users
        (usr_id,usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role)
        OVERRIDING SYSTEM VALUE VALUES (COALESCE($1::bigint,nextval(pg_get_serial_sequence('public.users','usr_id'))),$2,$3,'private-phone',$4,$5,$6,$7) RETURNING usr_id`,
      [label === "author" ? authorId : label === "subject" ? subjectId : null, label === "author" ? actor.name : label,
        actor.lastName, email(label), hash, label !== "author", label === "admin" ? "general_administrator" : label === "manager" ? "establishment_manager" : null])).rows[0].usr_id;
    }
    resources.establishment = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_contact_email) VALUES ($1,'private-address',false,'private-contact@example.test') RETURNING est_id", [marker])).rows[0].est_id;
    resources.user = subjectId;
    resources.membership = (await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [subjectId])).rows[0].mbr_id;
    resources.route = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status) VALUES ('private-route','easy','linear','unpublished') RETURNING rte_id")).rows[0].rte_id;
    resources.event = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      VALUES ($1,'private-event','private-description','2035-01-01T12:00Z','2035-01-01T13:00Z','informational','unpublished',false) RETURNING evt_id`, [resources.establishment])).rows[0].evt_id;
    resources.ride = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,'private-ride','private-meeting','2035-01-01T12:00Z','2035-01-01T13:00Z',2,0,'2034-12-01T12:00Z','2035-01-01T10:00Z','unpublished',false) RETURNING ord_id`, [resources.establishment, resources.route])).rows[0].ord_id;
    resources.parking = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2035-01-01T12:00Z','2035-01-01T13:00Z',2,0,false) RETURNING pbl_id`, [resources.establishment])).rows[0].pbl_id;
    resources.merchandise = (await db.owner.query("INSERT INTO public.merchandise_products(mpr_description) VALUES ('private-product') RETURNING mpr_id")).rows[0].mpr_id;
    resources.reservation = (await db.owner.query(`INSERT INTO public.reservations(rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,$2,$3,'2034-12-01T12:00Z','confirmed',0) RETURNING rsv_id`, [subjectId, resources.parking, resources.establishment])).rows[0].rsv_id;
    resources.account = (await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id) VALUES ($1) RETURNING cac_id", [subjectId])).rows[0].cac_id;
    resources.creditMovement = (await db.owner.query(`INSERT INTO public.credit_movements(cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_reason_type,cmv_comment,cmv_origin,cmv_usr_responsible_id,cmv_balance_after)
      VALUES ($1,'2030-01-01T12:00Z','admin_increase','credit','private-concept',1,'correction','private-comment','human',$2,1) RETURNING cmv_id`, [resources.account, authorId])).rows[0].cmv_id;
  }, 20000);
  beforeEach(async () => {
    await db.owner.query("DELETE FROM public.operation_records WHERE orc_id=ANY($1::bigint[])", [recordIds]);
    await db.owner.query(`INSERT INTO public.operation_records(orc_id,orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id)
      OVERRIDING SYSTEM VALUE SELECT n+100,'2030-01-01T12:00Z'::timestamptz+n*interval '1 second','update','human',$1,$2 FROM generate_series(0,22) n`, [authorId, resources.establishment]);
    expected = [];
    for (const [index, [type, column, operationType]] of [
      ["user", "orc_usr_id", "activate"], ["membership", "orc_mbr_id", "confirm_membership"],
      ["establishment", "orc_est_id", "update"], ["route", "orc_rte_id", "update"], ["event", "orc_evt_id", "publish"],
      ["ride", "orc_ord_id", "withdraw"], ["parking", "orc_pbl_id", "cancel"], ["merchandise", "orc_mpr_id", "create"],
      ["reservation", "orc_rsv_id", "cancel"], ["creditMovement", "orc_cmv_id", "credit_increase"],
    ].entries()) {
      const id = index === 0 ? bigintRecordId : index === 1 ? maximumRecordId : String(200 + index), system = type === "establishment";
      const summary = { id, occurredAt: "2031-01-01T12:00:00.000001Z", operationType, origin: system ? "system" : "human",
        responsibleUser: system ? null : actor, systemOrigin: system ? "fixture.maintenance" : null, resource: { type, id: resources[type] } };
      const detail = { ...summary, changeSummary: type === "route" ? "Cambio descriptivo" : null,
        previousValues: type === "route" ? previousValues : null, newValues: type === "route" ? newValues : null };
      await db.owner.query(`INSERT INTO public.operation_records(orc_id,orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_system_origin,${column},orc_change_summary,orc_previous_values,orc_new_values)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb)`,
      [id, summary.occurredAt, operationType, summary.origin, system ? null : authorId, summary.systemOrigin, resources[type],
        detail.changeSummary, detail.previousValues === null ? null : JSON.stringify(detail.previousValues), detail.newValues === null ? null : JSON.stringify(detail.newValues)]);
      expected.push(detail);
    }
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_id=ANY($1::bigint[])", [recordIds]);
        for (const [table, key, id] of [["credit_movements", "cmv_id", resources.creditMovement], ["reservations", "rsv_id", resources.reservation],
          ["organized_rides", "ord_id", resources.ride], ["events", "evt_id", resources.event], ["parking_blocks", "pbl_id", resources.parking],
          ["routes", "rte_id", resources.route], ["merchandise_products", "mpr_id", resources.merchandise],
          ["memberships", "mbr_id", resources.membership], ["credit_accounts", "cac_id", resources.account]]) {
          if (id) await db.owner.query(`DELETE FROM public.${table} WHERE ${key}=$1`, [id]);
        }
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], Object.values(users)]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [Object.values(users)]);
        if (resources.establishment) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [resources.establishment]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "registered", "author", "subject"].map(email) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 20000);

  it("returns default and bounded pages in timestamp/ numeric BIGINT order with exact summaries", async () => {
    const admin = await login(), response = await admin.get(root).expect(200).expect("Cache-Control", "no-store");
    expect(Object.keys(response.body).sort()).toEqual(["items", "pagination"]);
    expect(response.body.pagination).toEqual({ page: 1, pageSize: 20, hasNextPage: true });
    expect(response.body.items).toHaveLength(20);
    expect(response.body.items.slice(0, 10).map(item => item.id)).toEqual([maximumRecordId, bigintRecordId, "209", "208", "207", "206", "205", "204", "203", "202"]);
    expect(response.body.items.slice(10).map(item => item.id)).toEqual(Array.from({ length: 10 }, (_, i) => String(122 - i)));
    for (const item of response.body.items) expect(Object.keys(item).sort()).toEqual(["id", "occurredAt", "operationType", "origin", "resource", "responsibleUser", "systemOrigin"]);
    const second = await admin.get(root + "?page=2").expect(200);
    expect(second.body.items.map(item => item.id)).toEqual(Array.from({ length: 13 }, (_, i) => String(112 - i)));
    expect(second.body.pagination).toEqual({ page: 2, pageSize: 20, hasNextPage: false });
    expect((await admin.get(root + "?pageSize=100").expect(200)).body.items).toHaveLength(33);
    expect((await admin.get(root + "?pageSize=2&page=2").expect(200)).body.items.map(item => item.id)).toEqual(["209", "208"]);
    expect((await admin.get(root + "?page=9007199254740991&pageSize=100").expect(200)).body).toEqual({ items: [], pagination: { page: 9007199254740991, pageSize: 100, hasNextPage: false } });
  });
  it("returns an empty collection when no records exist", async () => {
    await db.owner.query("DELETE FROM public.operation_records WHERE orc_id=ANY($1::bigint[])", [recordIds]);
    expect((await (await login()).get(root).expect(200)).body).toEqual({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
  });
  it("finds parts of the current name and surname, treating wildcard characters as literal text", async () => {
    const admin = await login();
    for (const responsible of ["aUTOR", "pRUEBA 李", "actual prueba", "  AUTOR actual Prueba 李  "]) {
      const { body } = await admin.get(root).query({ responsible, pageSize: 100 }).expect(200);
      expect(body.items).toHaveLength(32);
      expect(body.items.every(item => item.responsibleUser?.id === authorId)).toBe(true);
    }
    for (const responsible of ["%", "_", "\\"]) {
      expect((await admin.get(root).query({ responsible }).expect(200)).body.items).toEqual([]);
    }
    try {
      await db.owner.query("UPDATE public.users SET usr_name=$1 WHERE usr_id=$2", ["Autor %_\\ literal", authorId]);
      expect((await admin.get(root).query({ responsible: "%_\\", resourceType: "route" }).expect(200)).body.items.map(item => item.id)).toEqual(["203"]);
    } finally { await db.owner.query("UPDATE public.users SET usr_name=$2 WHERE usr_id=$1", [authorId, actor.name]); }
  });
  it("applies combined filters before pagination and keeps system operations when no responsible is requested", async () => {
    const admin = await login();
    const updated = (await admin.get(root).query({ operationType: "update" }).expect(200)).body;
    expect(updated.items.slice(0, 3).map(item => item.id)).toEqual(["203", "202", "122"]);
    expect(updated.items[1]).toMatchObject({ origin: "system", responsibleUser: null });
    const credits = (await admin.get(root).query({ resourceType: "creditMovement" }).expect(200)).body;
    expect(credits.items.map(item => item.id)).toEqual(["209"]);
    const filters = { operationType: "update", resourceType: "establishment", responsible: "autor" };
    const first = (await admin.get(root).query(filters).expect(200)).body;
    expect(first.items.map(item => item.id)).toEqual(Array.from({ length: 20 }, (_, i) => String(122 - i)));
    expect(first.pagination).toEqual({ page: 1, pageSize: 20, hasNextPage: true });
    const second = (await admin.get(root).query({ ...filters, page: 2 }).expect(200)).body;
    expect(second.items.map(item => item.id)).toEqual(["102", "101", "100"]);
    expect(second.pagination).toEqual({ page: 2, pageSize: 20, hasNextPage: false });
    expect((await admin.get(root).query({ ...filters, from: "2030-01-02" }).expect(200)).body.items).toEqual([]);
    expect((await admin.get(root).query({ to: "2030-01-01", pageSize: 100 }).expect(200)).body.items).toHaveLength(23);
    const tied = (await admin.get(root).query({ from: "2031-01-01", to: "2031-01-01" }).expect(200)).body;
    expect(tied.items.slice(0, 3).map(item => item.id)).toEqual([maximumRecordId, bigintRecordId, "209"]);
  });
  it.each([
    ["2030-03-31", "2030-03-30T23:00:00Z", "2030-03-31T22:00:00Z"],
    ["2030-10-27", "2030-10-26T22:00:00Z", "2030-10-27T23:00:00Z"],
  ])("uses both Madrid midnights on %s including adjacent instants only inside the interval", async (day, first, next) => {
    await db.owner.query(`INSERT INTO public.operation_records(orc_id,orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id)
      OVERRIDING SYSTEM VALUE SELECT id, instant, 'update', 'human', $1, $2 FROM (VALUES
        (230, $3::timestamptz - interval '1 microsecond'), (231, $3::timestamptz),
        (232, $4::timestamptz - interval '1 microsecond'), (233, $4::timestamptz)) boundaries(id, instant)`,
    [authorId, resources.establishment, first, next]);
    const { body } = await (await login()).get(root).query({ from: day, to: day }).expect(200);
    expect(body.items.map(item => item.id)).toEqual(["232", "231"]);
    expect(body.items[0].occurredAt).toMatch(/\.999999Z$/u);
  });
  it("includes the current Madrid day in each preset with the correct number of calendar days", async () => {
    await db.owner.query(`INSERT INTO public.operation_records(orc_id,orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id)
      OVERRIDING SYSTEM VALUE SELECT id, ((statement_timestamp() AT TIME ZONE 'Europe/Madrid')::date - days)::timestamp
        AT TIME ZONE 'Europe/Madrid', 'update', 'human', $1, $2
        FROM (VALUES (230, 0), (231, 6), (232, 7), (233, 29), (234, 30)) offsets(id, days)`, [authorId, resources.establishment]);
    const admin = await login();
    for (const [period, expectedIds] of [["today", ["230"]], ["last7", ["230", "231"]], ["last30", ["230", "231", "232", "233"]]]) {
      const { body } = await admin.get(root).query({ period, resourceType: "establishment", pageSize: 100 }).expect(200);
      expect(body.items.map(item => item.id).filter(id => Number(id) >= 230 && Number(id) <= 234)).toEqual(expectedIds);
    }
  });
  it("returns exact details for all ten principal types, human/system origins, stored JSON and SQL NULL", async () => {
    const admin = await login();
    for (const detail of expected) {
      const response = await admin.get(`${root}/${detail.id}`).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual(detail);
      expect(Object.keys(response.body)).toHaveLength(10);
      expect(JSON.stringify(response.body)).not.toMatch(/orc_|usr_|private-|password|associationProof|storageLocator/u);
    }
  });
  it("uses the current related name even when the historical actor is inactive and has no role", async () => {
    const admin = await login();
    try {
      await db.owner.query("UPDATE public.users SET usr_name='Nombre actualizado' WHERE usr_id=$1", [authorId]);
      const detail = (await admin.get(`${root}/${bigintRecordId}`).expect(200)).body;
      expect(detail.responsibleUser).toEqual({ ...actor, name: "Nombre actualizado" });
      expect(detail.resource).toEqual({ type: "user", id: subjectId });
    } finally { await db.owner.query("UPDATE public.users SET usr_name=$2 WHERE usr_id=$1", [authorId, actor.name]); }
  });
  it("requires a valid active administrator for both queries without leaking record existence", async () => {
    for (const endpoint of [root, `${root}?responsible=autor&period=today`, `${root}/${bigintRecordId}`, `${root}/9223372036854775806`]) {
      problem(await request(app).get(endpoint), 401);
      problem(await request(app).get(endpoint).set("Cookie", "caferacer.sid=s%3Ainvalid.signature"), 401);
      for (const label of ["manager", "registered"]) problem(await (await login(label)).get(endpoint), 403);
    }
  });
  it("revalidates account state and role and rejects expired stored sessions", async () => {
    for (const change of ["inactive", "demoted", "expired"]) {
      const admin = await login();
      try {
        if (change === "expired") await db.owner.query("UPDATE public.http_sessions SET sess=jsonb_set(sess::jsonb,'{lastActivityAt}',to_jsonb($2::bigint)) WHERE sess->'user'->>'id'=$1", [users.admin, Date.now() - 15 * 86400000]);
        else await db.owner.query("UPDATE public.users SET usr_active=$2,usr_administrative_role=$3 WHERE usr_id=$1", [users.admin, change !== "inactive", change === "demoted" ? null : "general_administrator"]);
        problem(await admin.get(root), 401); problem(await admin.get(`${root}/${bigintRecordId}`), 401);
      } finally { await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.admin]); }
    }
  });
  it("rejects unknown, repeated and invalid pagination and detail parameters", async () => {
    const admin = await login();
    for (const query of ["filter=x", "search=x", "sort=id", "page=1&page=1", "pageSize=2&pageSize=2", "page=", "page=0", "page=-1", "page=1.5", "page=1e2", "page=%201", "page=9007199254740992", "pageSize=0", "pageSize=101",
      "responsible=a&responsible=b", "operationType=delete", "resourceType=constructor", "from=2030-03-32", "from=2030-03-02&to=2030-03-01", "period=today&to=2030-03-01"]) problem(await admin.get(`${root}?${query}`), 400);
    for (const query of ["page=1", "pageSize=20", "x=1&x=2", "responsible=autor"]) problem(await admin.get(`${root}/${bigintRecordId}?${query}`), 400);
    for (const id of ["0", "01", "-1", "1.0", "1e3", "abc", "9223372036854775808", "%20", "%2F", "%E0%A4%A"]) problem(await admin.get(`${root}/${id}`), 400);
    problem(await admin.get(`${root}/9223372036854775806`), 404);
  });
  it("leaves records and business data unchanged, needs no GET CSRF and offers no writes", async () => {
    const admin = await login(), token = (await admin.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    const before = await db.snapshot(), records = (await db.owner.query("SELECT * FROM public.operation_records ORDER BY orc_id")).rows;
    const sessionRows = (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows;
    for (let repeat = 0; repeat < 2; repeat++) {
      await admin.get(root).set("X-CSRF-Token", "not-required-for-get").expect(200);
      await admin.get(`${root}/${bigintRecordId}`).expect(200);
    }
    for (const method of ["post", "put", "patch", "delete"]) problem(await admin[method](`${root}/${bigintRecordId}`).set("Origin", origin).set("X-CSRF-Token", token).send({ operationType: "update" }), 404);
    expect((await db.owner.query("SELECT * FROM public.operation_records ORDER BY orc_id")).rows).toEqual(records);
    expect(await db.snapshot()).toEqual(before);
    expect(JSON.stringify((await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows) === JSON.stringify(sessionRows)).toBe(true);
  });
});
