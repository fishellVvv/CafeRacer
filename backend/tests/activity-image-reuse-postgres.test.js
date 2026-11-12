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
import * as establishments from "../src/modules/establishments/establishments.repository.js";
import * as userRepository from "../src/modules/users/users.repository.js";
import * as routeRepository from "../src/modules/routes/routes.repository.js";
import * as merchandiseRepository from "../src/modules/merchandise/merchandise.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("reuse of activity images", () => {
  let db, restore, pool, store, app, manager, admin, other;
  const ids = {}, users = [], files = [], products = [], sessions = new Set();
  const marker = `reuse-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia";
  const secret = randomBytes(48).toString("base64url");
  const url = (type, id) => `/api/v1/${type === "event" ? "events" : type === "ride" ? "organized-rides" : type === "route" ? "routes" : type === "merchandise" ? "admin/merchandise" : "establishments"}/${id}/images`;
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
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[]) OR orc_ord_id=ANY($2::bigint[]) OR orc_est_id=ANY($3::bigint[]) OR orc_rte_id=ANY($4::bigint[]) OR orc_mpr_id=ANY($5::bigint[])", [[ids.e1, ids.e2, ids.e3], [ids.r1, ids.r2], [ids.one, ids.two], [ids.route, ids.routeA, ids.routeB, ids.central].filter(Boolean), products]);
        await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=ANY($1::bigint[])", [products]);
        await db.owner.query("DELETE FROM public.route_images WHERE rti_rte_id=ANY($1::bigint[])", [[ids.route, ids.routeA, ids.routeB, ids.central].filter(Boolean)]);
        await db.owner.query("DELETE FROM public.establishment_images WHERE esi_est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=ANY($1::bigint[])", [[ids.e1, ids.e2, ids.e3]]);
        await db.owner.query("DELETE FROM public.organized_ride_images WHERE ori_ord_id=ANY($1::bigint[])", [[ids.r1, ids.r2]]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=ANY($1::bigint[])", [products]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [[ids.e1, ids.e2, ids.e3]]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [[ids.r1, ids.r2]]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [[ids.route, ids.routeA, ids.routeB, ids.central].filter(Boolean)]);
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
  it("reuses images in both directions between establishments, events and rides", async () => {
    for (const label of ["estFile", "eventFile", "rideFile", "foreign", "raceEst", "userRace"]) {
      ids[label] = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height) VALUES ('image',$1,'test','image/png',1,1,1) RETURNING fil_id", [marker + label])).rows[0].fil_id;
      files.push(ids[label]);
    }
    for (const [file, position] of [[ids.estFile, 0], [ids.raceEst, 1], [ids.userRace, 2]])
      await db.owner.query("INSERT INTO public.establishment_images(esi_est_id,esi_fil_id,esi_is_primary,esi_sort_order) VALUES ($1,$2,false,$3)", [ids.one, file, position]);
    await db.owner.query("INSERT INTO public.establishment_images(esi_est_id,esi_fil_id,esi_is_primary,esi_sort_order) VALUES ($1,$2,false,0)", [ids.two, ids.foreign]);
    await db.owner.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,false,9)", [ids.e2, ids.eventFile]);
    await db.owner.query("INSERT INTO public.organized_ride_images(ori_ord_id,ori_fil_id,ori_is_primary,ori_sort_order) VALUES ($1,$2,false,9)", [ids.r2, ids.rideFile]);
    const expired = createAssociationProof({ userId: ids.manager, fileId: ids.estFile, kind: "image", targetType: "event", targetId: ids.e2 }, secret, Date.now() - 3600000);
    expect((await put(manager, "event", ids.e2, [{ ...entry(ids.estFile), associationProof: expired }, { ...entry(ids.eventFile), sortOrder: 2 }])).status).toBe(200);
    expect((await put(manager, "ride", ids.r2, [entry(ids.estFile), { ...entry(ids.rideFile), sortOrder: 2 }])).status).toBe(200);
    expect((await put(admin, "establishment", ids.two, [entry(ids.estFile), { ...entry(ids.foreign), sortOrder: 2 }])).status).toBe(200);
    const auditBefore = (await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_est_id=$1", [ids.one])).rows[0].n;
    expect((await put(manager, "establishment", ids.one, [entry(ids.eventFile), { ...entry(ids.rideFile), sortOrder: 2 },
      { ...entry(ids.estFile), sortOrder: 3 }, { ...entry(ids.raceEst), sortOrder: 4 }, { ...entry(ids.userRace), sortOrder: 5 }])).status).toBe(200);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_est_id=$1", [ids.one])).rows[0].n).toBe(auditBefore + 1);
    const rows = (await db.owner.query("SELECT esi_fil_id FROM public.establishment_images WHERE esi_est_id=$1 ORDER BY esi_sort_order", [ids.one])).rows;
    expect(rows.map(row => row.esi_fil_id)).toEqual([ids.eventFile, ids.rideFile, ids.estFile, ids.raceEst, ids.userRace]);
    await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=$1 AND evi_fil_id=$2", [ids.e2, ids.eventFile]);
    expect((await manager.get(url("establishment", ids.one))).body.items.map(image => image.fileId)).toContain(ids.eventFile);
  });
  it("requires authority on both resources even when the origin is public or inactive", async () => {
    await request(app).get(url("establishment", ids.two)).expect(200);
    expect((await put(manager, "event", ids.e2, [entry(ids.foreign)])).status).toBe(422);
    expect((await put(other, "establishment", ids.one, [entry(ids.foreign)])).status).toBe(403);
    expect((await put(manager, "establishment", ids.one, [entry(ids.orphan)])).status).toBe(422);
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [ids.two]);
    try {
      await request(app).get(url("establishment", ids.two)).expect(404);
      expect((await put(admin, "event", ids.e2, [entry(ids.foreign)])).status).toBe(200);
    } finally { await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=$1", [ids.two]); }
  });
  it("revalidates concurrent unlinking of an establishment origin", async () => {
    await db.owner.query("BEGIN"); await db.owner.query("SELECT est_id FROM public.establishments WHERE est_id=$1 FOR UPDATE", [ids.one]);
    await db.owner.query("DELETE FROM public.establishment_images WHERE esi_est_id=$1 AND esi_fil_id=$2", [ids.one, ids.raceEst]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = establishments.lockEstablishment;
    const spy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try {
      const pending = put(manager, "event", ids.e2, [entry(ids.raceEst)]); await started; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(422);
    } finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
  });
  it("coordinates opposite directions and rolls back an establishment audit failure", async () => {
    const e = [{ ...entry(ids.foreign), sortOrder: 0 }, { ...entry(ids.estFile), sortOrder: 1 }];
    const s = [{ ...entry(ids.eventFile), sortOrder: 0 }, { ...entry(ids.rideFile), sortOrder: 1 },
      { ...entry(ids.estFile), sortOrder: 2 }, { ...entry(ids.userRace), sortOrder: 3 }];
    const results = await Promise.all([put(admin, "event", ids.e2, e), put(manager, "establishment", ids.one, s)]);
    expect(results.map(result => result.status)).toEqual([200, 200]);
    const before = (await manager.get(url("establishment", ids.one))).body;
    const auditSpy = vi.spyOn(audit, "insertEstablishmentUpdate").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(manager, "establishment", ids.one, [entry(ids.rideFile)])).status).toBe(500); }
    finally { auditSpy.mockRestore(); }
    expect((await manager.get(url("establishment", ids.one))).body).toEqual(before);
  });
  it("rejects a changed manager assignment after waiting", async () => {
    await db.owner.query("BEGIN"); await db.owner.query("UPDATE public.users SET usr_est_managed_id=$2 WHERE usr_id=$1", [ids.manager, ids.two]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = userRepository.lockAdministrationUsers;
    const spy = vi.spyOn(userRepository, "lockAdministrationUsers").mockImplementationOnce(async (...args) => { announce(); return original(...args); });
    try {
      const pending = put(manager, "event", ids.e2, [entry(ids.userRace)]); await started; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(401);
    } finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); await db.owner.query("UPDATE public.users SET usr_est_managed_id=$2 WHERE usr_id=$1", [ids.manager, ids.one]); }
  });
  it("reuses images to and from routes without modifying the origin", async () => {
    manager = await login("manager");
    for (const label of ["routeA", "routeB"]) ids[label] = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [marker + label, ids.one])).rows[0].rte_id;
    ids.central = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','linear','published',$2,NULL) RETURNING rte_id`, [marker + "central", ids.one])).rows[0].rte_id;
    for (const label of ["routeFile", "routeBFile", "centralFile", "unlinkedRace", "publishRace", "privateRideFile"]) {
      ids[label] = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height) VALUES ('image',$1,'test','image/png',1,1,1) RETURNING fil_id", [marker + label])).rows[0].fil_id;
      files.push(ids[label]);
    }
    for (const [route, file, position] of [[ids.routeA, ids.routeFile, 0], [ids.routeA, ids.unlinkedRace, 1], [ids.routeA, ids.publishRace, 2], [ids.routeB, ids.routeBFile, 0], [ids.central, ids.centralFile, 0], [ids.route, ids.privateRideFile, 0]])
      await db.owner.query("INSERT INTO public.route_images(rti_rte_id,rti_fil_id,rti_is_primary,rti_sort_order) VALUES ($1,$2,false,$3)", [route, file, position]);
    const expired = createAssociationProof({ userId: ids.manager, fileId: ids.routeFile, kind: "image", targetType: "route", targetId: ids.routeB }, secret, Date.now() - 3600000);
    expect((await put(manager, "route", ids.routeB, [{ ...entry(ids.routeFile), associationProof: expired }, { ...entry(ids.routeBFile), sortOrder: 2 }])).status).toBe(200);
    for (const [type, target] of [["establishment", ids.one], ["event", ids.e2], ["ride", ids.r2]])
      expect((await put(manager, type, target, [entry(ids.routeFile)])).status).toBe(200);
    for (const [type, target, file, position] of [["establishment", ids.one, ids.estFile, 8], ["event", ids.e2, ids.eventFile, 9], ["ride", ids.r2, ids.rideFile, 9]]) {
      const table = type === "establishment" ? "establishment_images" : type === "event" ? "event_images" : "organized_ride_images";
      const columns = type === "establishment" ? "esi_est_id,esi_fil_id,esi_is_primary,esi_sort_order" : type === "event" ? "evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order" : "ori_ord_id,ori_fil_id,ori_is_primary,ori_sort_order";
      await db.owner.query(`INSERT INTO public.${table}(${columns}) VALUES ($1,$2,false,$3)`, [target, file, position]);
      expect((await put(manager, "route", ids.routeB, [entry(file)])).status).toBe(200);
    }
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.route_images WHERE rti_rte_id=$1", [ids.routeA])).rows[0].n).toBe(3);
    await db.owner.query("DELETE FROM public.route_images WHERE rti_rte_id=$1 AND rti_fil_id=$2", [ids.routeA, ids.routeFile]);
    expect((await manager.get(url("event", ids.e2))).body.items.map(image => image.fileId)).toContain(ids.routeFile);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files WHERE fil_id=$1", [ids.routeFile])).rows[0].n).toBe(1);
  });
  it("does not infer route permissions from publication, origin or a published ride", async () => {
    await request(app).get(url("route", ids.central)).expect(200);
    expect((await put(manager, "event", ids.e2, [entry(ids.centralFile)])).status).toBe(422);
    expect((await put(manager, "route", ids.central, [])).status).toBe(403);
    await db.owner.query("UPDATE public.routes SET rte_publication_status='withdrawn' WHERE rte_id=$1", [ids.central]);
    expect((await put(manager, "ride", ids.r2, [entry(ids.centralFile)])).status).toBe(422);
    expect((await put(admin, "event", ids.e2, [entry(ids.centralFile)])).status).toBe(200);
    expect((await put(admin, "route", ids.central, [])).status).toBe(200);
    await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='published' WHERE ord_id=$1", [ids.r1]);
    await request(app).get(`/api/v1/organized-rides/${ids.r1}`).expect(200);
    expect((await put(manager, "event", ids.e2, [entry(ids.privateRideFile)])).status).toBe(422);
    expect((await put(manager, "route", ids.route, [])).status).toBe(403);
    await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='unpublished' WHERE ord_id=$1", [ids.r1]);
  });
  it("revalidates a route origin unlinked while awaiting its lock", async () => {
    await db.owner.query("BEGIN"); await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_id=$1 FOR UPDATE", [ids.routeA]);
    await db.owner.query("DELETE FROM public.route_images WHERE rti_rte_id=$1 AND rti_fil_id=$2", [ids.routeA, ids.unlinkedRace]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = routeRepository.lockManagedRoute;
    const spy = vi.spyOn(routeRepository, "lockManagedRoute").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try { const pending = put(manager, "event", ids.e2, [entry(ids.unlinkedRace)]); await started; await db.owner.query("COMMIT"); expect((await pending).status).toBe(422); }
    finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
  });
  it("rejects reuse by a manager after a concurrent transfer to central administration", async () => {
    await db.owner.query("BEGIN");
    await db.owner.query("UPDATE public.routes SET rte_publication_status='published',rte_est_responsible_id=NULL WHERE rte_id=$1", [ids.routeA]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = routeRepository.lockManagedRoute;
    const spy = vi.spyOn(routeRepository, "lockManagedRoute").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try { const pending = put(manager, "route", ids.routeB, [entry(ids.publishRace)]); await started; await db.owner.query("COMMIT"); expect((await pending).status).toBe(422); }
    finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
    await db.owner.query("UPDATE public.routes SET rte_publication_status='withdrawn' WHERE rte_id=$1", [ids.routeA]);
    expect((await put(manager, "route", ids.routeB, [entry(ids.publishRace)])).status).toBe(422);
    expect((await put(admin, "route", ids.routeB, [entry(ids.publishRace)])).status).toBe(200);
  });
  it("serializes opposite reuse directions and rolls back route audit failures", async () => {
    const eventImages = [{ ...entry(ids.publishRace), sortOrder: 0 }, { ...entry(ids.centralFile), sortOrder: 1 }];
    const routeImages = [{ ...entry(ids.publishRace), sortOrder: 0 }, { ...entry(ids.centralFile), sortOrder: 1 }];
    const results = await Promise.all([put(admin, "event", ids.e2, eventImages), put(admin, "route", ids.routeB, routeImages)]);
    expect(results.map(result => result.status)).toEqual([200, 200]);
    const before = (await admin.get(url("route", ids.routeB))).body;
    const auditSpy = vi.spyOn(audit, "insertRouteUpdate").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(admin, "route", ids.routeB, [entry(ids.publishRace)])).status).toBe(500); } finally { auditSpy.mockRestore(); }
    expect((await admin.get(url("route", ids.routeB))).body).toEqual(before);
  });
  it("reuses merchandise in all destinations and all other resource types into a draft", async () => {
    for (const label of ["productDraft", "productPublished", "productWithdrawn", "productTarget"]) {
      const status = label === "productPublished" ? "published" : label === "productWithdrawn" ? "withdrawn" : "draft";
      ids[label] = (await db.owner.query(`INSERT INTO public.merchandise_products(mpr_name,mpr_description,mpr_category,mpr_price_eur,mpr_publication_status)
        VALUES ($1,'test','clothing','12.30',$2) RETURNING mpr_id`, [marker + label, status])).rows[0].mpr_id;
      products.push(ids[label]);
    }
    for (const label of ["merchDraft", "merchPublished", "merchWithdrawn", "merchRace", "fromEst", "fromRoute", "fromEvent", "fromRide"]) {
      ids[label] = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height) VALUES ('image',$1,'test','image/png',1,1,1) RETURNING fil_id", [marker + label])).rows[0].fil_id;
      files.push(ids[label]);
    }
    for (const [product, file, order, primary] of [[ids.productDraft, ids.merchDraft, 0, true], [ids.productDraft, ids.merchRace, 1, false], [ids.productPublished, ids.merchPublished, 0, true], [ids.productWithdrawn, ids.merchWithdrawn, 0, true]])
      await db.owner.query("INSERT INTO public.merchandise_product_images(mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,$3,$4)", [product, file, primary, order]);
    await request(app).get(`/api/v1/merchandise/${ids.productPublished}`).expect(200);
    expect((await put(manager, "event", ids.e2, [entry(ids.merchPublished)])).status).toBe(422);
    const expired = createAssociationProof({ userId: ids.admin, fileId: ids.merchDraft, kind: "image", targetType: "establishment", targetId: ids.one }, secret, Date.now() - 3600000);
    expect((await put(admin, "establishment", ids.one, [{ ...entry(ids.merchDraft), associationProof: expired }])).status).toBe(200);
    for (const [type, target, file] of [["route", ids.routeB, ids.merchDraft], ["event", ids.e2, ids.merchPublished], ["ride", ids.r2, ids.merchWithdrawn], ["merchandise", ids.productTarget, ids.merchDraft]])
      expect((await put(admin, type, target, [entry(file)])).status).toBe(200);
    for (const [table, columns, target, file] of [
      ["establishment_images", "esi_est_id,esi_fil_id,esi_is_primary,esi_sort_order", ids.one, ids.fromEst],
      ["route_images", "rti_rte_id,rti_fil_id,rti_is_primary,rti_sort_order", ids.routeB, ids.fromRoute],
      ["event_images", "evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order", ids.e2, ids.fromEvent],
      ["organized_ride_images", "ori_ord_id,ori_fil_id,ori_is_primary,ori_sort_order", ids.r2, ids.fromRide],
    ]) {
      await db.owner.query(`INSERT INTO public.${table}(${columns}) VALUES ($1,$2,false,99)`, [target, file]);
      expect((await put(admin, "merchandise", ids.productTarget, [{ ...entry(file), isPrimary: true }])).status).toBe(200);
    }
    const token = (await admin.get("/api/v1/auth/csrf")).body.csrfToken;
    expect((await admin.post(`/api/v1/admin/merchandise/${ids.productTarget}/publish`).set("Origin", origin).set("X-CSRF-Token", token)).status).toBe(200);
    const updated = await put(admin, "merchandise", ids.productTarget, [{ ...entry(ids.merchPublished), isPrimary: true }]);
    expect(updated.status).toBe(200);
    expect((await put(admin, "merchandise", ids.productTarget, [])).status).toBe(422);
    const publicDto = (await request(app).get(`/api/v1/merchandise/${ids.productTarget}`).expect(200)).body;
    const privateDto = (await admin.get(`/api/v1/admin/merchandise/${ids.productTarget}`).expect(200)).body;
    expect(publicDto.primaryImageFileId).toBe(ids.merchPublished); expect(privateDto.images).toEqual(publicDto.images);
    await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=$1 AND mpi_fil_id=$2", [ids.productDraft, ids.merchDraft]);
    expect((await admin.get(url("route", ids.routeB))).body.items.map(image => image.fileId)).toContain(ids.merchDraft);
  });
  it("accepts an authorized origin even alongside an unauthorized product origin", async () => {
    expect((await put(manager, "ride", ids.r2, [entry(ids.merchPublished)])).status).toBe(200);
    expect((await put(manager, "event", ids.e2, [entry(ids.orphan)])).status).toBe(422);
  });
  it("revalidates a product origin unlinked while waiting", async () => {
    await db.owner.query("BEGIN"); await db.owner.query("SELECT mpr_id FROM public.merchandise_products WHERE mpr_id=$1 FOR UPDATE", [ids.productDraft]);
    await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=$1 AND mpi_fil_id=$2", [ids.productDraft, ids.merchRace]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = merchandiseRepository.lockProduct;
    const spy = vi.spyOn(merchandiseRepository, "lockProduct").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try { const pending = put(admin, "event", ids.e2, [entry(ids.merchRace)]); await started; await db.owner.query("COMMIT"); expect((await pending).status).toBe(422); }
    finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
  });
  it("rechecks withdrawal after waiting and coordinates opposite product-route writes", async () => {
    await db.owner.query("BEGIN"); await db.owner.query("UPDATE public.merchandise_products SET mpr_publication_status='withdrawn' WHERE mpr_id=$1", [ids.productTarget]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = merchandiseRepository.lockProduct;
    const spy = vi.spyOn(merchandiseRepository, "lockProduct").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try { const pending = put(admin, "merchandise", ids.productTarget, []); await started; await db.owner.query("COMMIT"); expect((await pending).status).toBe(200); }
    finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
    expect((await put(admin, "merchandise", ids.productTarget, [entry(ids.fromRoute)])).status).toBe(200);
    const productImages = [{ ...entry(ids.fromRoute), sortOrder: 0 }, { ...entry(ids.merchPublished), sortOrder: 1 }];
    const routeImages = [{ ...entry(ids.fromRoute), sortOrder: 0 }, { ...entry(ids.merchPublished), sortOrder: 1 }];
    const result = await Promise.all([put(admin, "merchandise", ids.productTarget, productImages), put(admin, "route", ids.routeB, routeImages)]);
    expect(result.map(value => value.status)).toEqual([200, 200]);
    const csrf = (await admin.get("/api/v1/auth/csrf")).body.csrfToken;
    const [gallery, edit] = await Promise.all([
      put(admin, "merchandise", ids.productTarget, productImages),
      admin.patch(`/api/v1/admin/merchandise/${ids.productTarget}`).set("Origin", origin).set("X-CSRF-Token", csrf).send({ description: "Edición concurrente" }),
    ]);
    expect([gallery.status, edit.status]).toEqual([200, 200]);
    const before = (await admin.get(`/api/v1/admin/merchandise/${ids.productTarget}`)).body;
    const spyAudit = vi.spyOn(audit, "insertMerchandiseOperation").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(admin, "merchandise", ids.productTarget, [entry(ids.merchPublished)])).status).toBe(500); } finally { spyAudit.mockRestore(); }
    expect((await admin.get(`/api/v1/admin/merchandise/${ids.productTarget}`)).body).toEqual(before);
  });
});
