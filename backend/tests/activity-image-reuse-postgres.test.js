import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { createAssociationProof } from "../src/modules/files/association-proof.js";
import * as audit from "../src/modules/audit/audit.repository.js";
import * as activities from "../src/modules/activities/activities.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("reuse of activity images", () => {
  let db, restore, pool, store, app, manager, admin, other;
  const ids = {}, users = [], files = [], sessions = new Set();
  const marker = `reuse-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia";
  const secret = randomBytes(48).toString("base64url");
  const url = (type, id) => `/api/v1/${type === "event" ? "events" : "organized-rides"}/${id}/images`;
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  async function put(agent, type, id, images) {
    const token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    return agent.put(url(type, id)).set("Origin", origin).set("X-CSRF-Token", token).send({ images });
  }
  const entry = fileId => ({ fileId, isPrimary: false, sortOrder: 1 });
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileProofSecret: secret,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const name of ["one", "two"]) ids[name] = (await db.owner.query(
      "INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',true,40,-3) RETURNING est_id", [marker + name])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "other"]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role,usr_est_managed_id)
        VALUES ('Test','User','1',$1,$2,true,$3,$4) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash,
        label === "admin" ? "general_administrator" : "establishment_manager", label === "admin" ? null : label === "manager" ? ids.one : ids.two])).rows[0].usr_id;
      users.push(ids[label]);
    }
    ids.route = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status) VALUES ($1,'easy','linear','unpublished') RETURNING rte_id", [marker])).rows[0].rte_id;
    for (const [label, est, status] of [["e1", ids.one, "unpublished"], ["e2", ids.one, "unpublished"], ["e3", ids.two, "published"]]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
        VALUES ($1,$2,'test',now()+interval '1 day',now()+interval '2 days','informational',$3,false) RETURNING evt_id`, [est, marker + label, status])).rows[0].evt_id;
    }
    for (const [label, est] of [["r1", ids.one], ["r2", ids.one]]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
        VALUES ($1,$2,$3,'test',now()+interval '2 days',now()+interval '3 days',5,0,now(),now()+interval '1 day','unpublished',false) RETURNING ord_id`, [est, ids.route, marker + label])).rows[0].ord_id;
    }
    for (const label of ["event", "ride", "public", "orphan", "race", "move"]) {
      ids[label] = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height) VALUES ('image',$1,'test','image/png',1,1,1) RETURNING fil_id", [marker + label])).rows[0].fil_id; files.push(ids[label]);
    }
    for (const [event, file, position] of [[ids.e1, ids.event, 0], [ids.e1, ids.race, 1], [ids.e1, ids.move, 2], [ids.e3, ids.public, 0]])
      await db.owner.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,false,$3)", [event, file, position]);
    await db.owner.query("INSERT INTO public.organized_ride_images(ori_ord_id,ori_fil_id,ori_is_primary,ori_sort_order) VALUES ($1,$2,false,0)", [ids.r1, ids.ride]);
    [admin, manager, other] = await Promise.all([login("admin"), login("manager"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[]) OR orc_ord_id=ANY($2::bigint[])", [[ids.e1, ids.e2, ids.e3], [ids.r1, ids.r2]]);
        await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=ANY($1::bigint[])", [[ids.e1, ids.e2, ids.e3]]);
        await db.owner.query("DELETE FROM public.organized_ride_images WHERE ori_ord_id=ANY($1::bigint[])", [[ids.r1, ids.r2]]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [[ids.e1, ids.e2, ids.e3]]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [[ids.r1, ids.r2]]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [ids.route]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("reuses event-to-event, event-to-ride, ride-to-event and ride-to-ride", async () => {
    for (const [type, target, file] of [["event", ids.e2, ids.event], ["ride", ids.r2, ids.event], ["event", ids.e2, ids.ride], ["ride", ids.r2, ids.ride]]) {
      const response = await put(manager, type, target, [entry(file)]);
      expect(response.status).toBe(200); expect(response.body.items).toEqual([entry(file)]);
    }
    const expired = createAssociationProof({ userId: ids.manager, fileId: ids.event, kind: "image", targetType: "event", targetId: ids.e2 }, secret, Date.now() - 3600000);
    expect((await put(manager, "event", ids.e2, [{ ...entry(ids.event), associationProof: expired }])).status).toBe(200);
    await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=$1 AND evi_fil_id=$2", [ids.e1, ids.event]);
    expect((await manager.get(url("event", ids.e2))).body.items).toEqual([entry(ids.event)]);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files WHERE fil_id=$1", [ids.event])).rows[0].n).toBe(1);
  });
  it("checks both scopes and never treats public visibility or a bare ID as authority", async () => {
    await request(app).get(url("event", ids.e3)).expect(200);
    expect((await put(manager, "event", ids.e2, [entry(ids.public)])).status).toBe(422);
    expect((await put(manager, "event", ids.e2, [entry(ids.orphan)])).status).toBe(422);
    expect((await put(other, "event", ids.e2, [entry(ids.public)])).status).toBe(403);
    const before = (await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_evt_id=$1", [ids.e2])).rows[0].n;
    expect((await put(admin, "event", ids.e2, [entry(ids.public)])).status).toBe(200);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_evt_id=$1", [ids.e2])).rows[0].n).toBe(before + 1);
  });
  it("revalidates a source association removed while waiting", async () => {
    await db.owner.query("BEGIN"); await db.owner.query("SELECT evt_id FROM public.events WHERE evt_id=$1 FOR UPDATE", [ids.e1]);
    await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=$1 AND evi_fil_id=$2", [ids.e1, ids.race]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = activities.lockEvent;
    const spy = vi.spyOn(activities, "lockEvent").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try {
      const pending = put(manager, "event", ids.e2, [entry(ids.race)]); await started; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(422);
    } finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
  });
  it("revalidates source establishment changes and rolls back on audit failure", async () => {
    await db.owner.query("BEGIN"); await db.owner.query("UPDATE public.events SET evt_est_id=$2 WHERE evt_id=$1", [ids.e1, ids.two]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = activities.lockEvent;
    const spy = vi.spyOn(activities, "lockEvent").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try {
      const pending = put(manager, "event", ids.e2, [entry(ids.move)]); await started; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(422);
    } finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
    const before = (await admin.get(url("event", ids.e2))).body;
    const auditSpy = vi.spyOn(audit, "insertEventOperation").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(admin, "event", ids.e2, [entry(ids.move)])).status).toBe(500); } finally { auditSpy.mockRestore(); }
    expect((await admin.get(url("event", ids.e2))).body).toEqual(before);
  });
  it("coordinates reuse in opposite directions without partial galleries", async () => {
    const eventImages = [{ ...entry(ids.public), sortOrder: 0 }, { ...entry(ids.ride), sortOrder: 1 }];
    const rideImages = [{ ...entry(ids.ride), sortOrder: 0 }, { ...entry(ids.public), sortOrder: 1 }];
    const results = await Promise.all([put(manager, "event", ids.e2, eventImages), put(admin, "ride", ids.r1, rideImages)]);
    expect(results.map(result => result.status)).toEqual([200, 200]);
    expect((await manager.get(url("event", ids.e2))).body.items).toEqual(eventImages);
    expect((await admin.get(url("ride", ids.r1))).body.items).toEqual(rideImages);
  });
});
