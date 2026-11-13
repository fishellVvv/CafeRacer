import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { createAssociationProof } from "../src/modules/files/association-proof.js";
import * as routeRepository from "../src/modules/routes/routes.repository.js";
import * as establishments from "../src/modules/establishments/establishments.repository.js";
import * as audit from "../src/modules/audit/audit.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("route GPX association", () => {
  let db, restore, pool, store, app, manager, admin, other;
  const ids = {}, users = [], files = [], sessions = new Set(), objects = new Map();
  const marker = `route-gpx-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia de prueba";
  const secret = randomBytes(48).toString("base64url");
  const bytes = Buffer.from('<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="test"/>');
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  async function csrf(agent) { return (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken; }
  async function put(agent, id, body, proof) {
    const call = agent.put(`/api/v1/routes/${id}/gpx`).set("Origin", origin).set("X-CSRF-Token", await csrf(agent));
    if (proof !== undefined) call.set("X-Association-Proof", proof);
    return call.send(body);
  }
  async function waitForStarted(started) {
    let timer;
    try { await Promise.race([started, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("La operación no alcanzó el bloqueo esperado.")), 3000); })]); }
    finally { clearTimeout(timer); }
  }
  async function upload(agent, route) {
    const result = await agent.post("/api/v1/files/uploads").set("Origin", origin).set("X-CSRF-Token", await csrf(agent))
      .field("kind", "gpx").field("targetType", "route").field("targetId", route)
      .attach("file", bytes, { filename: "route.gpx", contentType: "application/gpx+xml" }).expect(201);
    files.push(result.body.fileId); return result.body;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: { upload: async (path, data) => { objects.set(path, Buffer.from(data)); return path; } }, fileProofSecret: secret,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const label of ["one", "two"]) ids[label] = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',true,40,-3) RETURNING est_id", [marker + label])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "other"]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role,usr_est_managed_id)
        VALUES ('Test','User','1',$1,$2,true,$3,$4) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash,
        label === "admin" ? "general_administrator" : "establishment_manager", label === "admin" ? null : label === "manager" ? ids.one : ids.two])).rows[0].usr_id;
      users.push(ids[label]);
    }
    for (const [name, est] of [["target", ids.one], ["source", ids.one], ["foreign", ids.two], ["central", null]]) {
      ids[name] = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
        VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [marker + name, est])).rows[0].rte_id;
    }
    ids.ride = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'test',now()+interval '2 days',now()+interval '3 days',5,0,now(),now()+interval '1 day','unpublished',false) RETURNING ord_id`, [ids.one, ids.target, marker])).rows[0].ord_id;
    [admin, manager, other] = await Promise.all([login("admin"), login("manager"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_rte_id=ANY($1::bigint[])", [[ids.target, ids.source, ids.foreign, ids.central]]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_ord_id=$1", [ids.ride]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=$1", [ids.ride]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [[ids.target, ids.source, ids.foreign, ids.central]]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("associates a previously uploaded GPX with a bound proof and preserves the exact representation", async () => {
    const file = await upload(manager, ids.target), before = (await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_rte_id=$1", [ids.target])).rows[0].n;
    const result = await put(manager, ids.target, { fileId: file.fileId }, file.associationProof);
    expect(result.status).toBe(200); expect(result.headers["cache-control"]).toBe("no-store");
    expect(result.body.hasGpx).toBe(true); expect(result.body).not.toHaveProperty("fileId");
    expect(Object.keys(result.body)).toHaveLength(15);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_rte_id=$1", [ids.target])).rows[0].n).toBe(before + 1);
    expect((await put(manager, ids.target, { fileId: file.fileId })).status).toBe(200);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_rte_id=$1", [ids.target])).rows[0].n).toBe(before + 1);
    const replacement = await upload(manager, ids.target);
    expect((await put(manager, ids.target, { fileId: replacement.fileId }, replacement.associationProof)).status).toBe(200);
    const records = (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_rte_id=$1 ORDER BY orc_id", [ids.target])).rows;
    expect(records).toHaveLength(before + 2);
    expect(records.at(-1)).toEqual({ orc_previous_values: { gpxFileId: file.fileId }, orc_new_values: { gpxFileId: replacement.fileId } });
  });
  it("rejects wrong proofs, invalid bodies and incompatible metadata", async () => {
    const file = await upload(manager, ids.target);
    for (const proof of [file.associationProof + "x", createAssociationProof({ userId: ids.manager, fileId: file.fileId, kind: "gpx", targetType: "route", targetId: ids.source }, secret),
      createAssociationProof({ userId: ids.manager, fileId: file.fileId, kind: "gpx", targetType: "route", targetId: ids.target }, secret, Date.now() - 3600000)])
      expect((await put(manager, ids.target, { fileId: file.fileId }, proof)).status).toBe(422);
    expect((await put(manager, ids.target, { fileId: file.fileId, associationProof: file.associationProof })).status).toBe(422);
    expect((await put(manager, ids.target, { fileId: "01" })).status).toBe(422);
    expect((await put(manager, ids.target, { fileId: file.fileId }, "bad header")).status).toBe(422);
    const token = await csrf(manager);
    await manager.put(`/api/v1/routes/${ids.target}/gpx`).set("Origin", origin).set("X-CSRF-Token", token)
      .set("X-Association-Proof", [file.associationProof, file.associationProof]).send({ fileId: file.fileId }).expect(422);
    expect((await put(manager, ids.target, { fileId: "9223372036854775807" })).status).toBe(422);
    const image = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height) VALUES ('image',$1,'test','image/png',1,1,1) RETURNING fil_id", [marker + "image"])).rows[0].fil_id; files.push(image);
    expect((await put(manager, ids.target, { fileId: image })).status).toBe(422);
    await db.owner.query("UPDATE public.files SET fil_mime_type='text/xml' WHERE fil_id=$1", [file.fileId]);
    try { expect((await put(manager, ids.target, { fileId: file.fileId }, file.associationProof)).status).toBe(422); }
    finally { await db.owner.query("UPDATE public.files SET fil_mime_type='application/gpx+xml' WHERE fil_id=$1", [file.fileId]); }
    expect((await put(other, ids.target, { fileId: file.fileId }, file.associationProof)).status).toBe(403);
    await manager.put(`/api/v1/routes/${ids.target}/gpx`).set("Origin", origin).send({ fileId: file.fileId }).expect(403);
    expect((await put(admin, "9223372036854775807", { fileId: file.fileId }, file.associationProof)).status).toBe(404);
  });
  it("reuses an authorized source, retains old files and rejects foreign or central origins", async () => {
    const source = await upload(manager, ids.source);
    expect((await put(manager, ids.source, { fileId: source.fileId }, source.associationProof)).status).toBe(200);
    const old = (await db.owner.query("SELECT rte_fil_gpx_id FROM public.routes WHERE rte_id=$1", [ids.target])).rows[0].rte_fil_gpx_id;
    expect((await put(manager, ids.target, { fileId: source.fileId })).status).toBe(200);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files WHERE fil_id=$1", [old])).rows[0].n).toBe(1);
    expect((await db.owner.query("SELECT rte_fil_gpx_id FROM public.routes WHERE rte_id=$1", [ids.source])).rows[0].rte_fil_gpx_id).toBe(source.fileId);
    const foreign = await upload(other, ids.foreign);
    expect((await put(other, ids.foreign, { fileId: foreign.fileId }, foreign.associationProof)).status).toBe(200);
    expect((await put(manager, ids.target, { fileId: foreign.fileId })).status).toBe(422);
    await db.owner.query("UPDATE public.routes SET rte_fil_gpx_id=$2 WHERE rte_id=$1", [ids.central, foreign.fileId]);
    expect((await put(manager, ids.target, { fileId: foreign.fileId })).status).toBe(422);
    expect((await put(admin, ids.target, { fileId: foreign.fileId })).status).toBe(200);
    for (const status of ["published", "withdrawn"]) {
      await db.owner.query("UPDATE public.routes SET rte_publication_status=$2,rte_est_responsible_id=NULL WHERE rte_id=$1", [ids.target, status]);
      expect((await put(manager, ids.target, { fileId: foreign.fileId })).status).toBe(403);
      expect((await put(admin, ids.target, { fileId: foreign.fileId })).status).toBe(200);
    }
    await db.owner.query("UPDATE public.routes SET rte_publication_status='unpublished',rte_est_responsible_id=$2 WHERE rte_id=$1", [ids.target, ids.one]);
  });
  it("rejects protected routes even for administrators and rolls back if audit fails", async () => {
    const file = await upload(manager, ids.target);
    await db.owner.query("INSERT INTO public.reservations(rsv_usr_id,rsv_ord_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent) VALUES ($1,$2,$3,now(),'confirmed',0)", [ids.other, ids.ride, ids.one]);
    try {
      expect((await put(manager, ids.target, { fileId: file.fileId }, file.associationProof)).status).toBe(409);
      const adminProof = createAssociationProof({ userId: ids.admin, fileId: file.fileId, kind: "gpx", targetType: "route", targetId: ids.target }, secret);
      expect((await put(admin, ids.target, { fileId: file.fileId }, adminProof)).status).toBe(409);
    } finally { await db.owner.query("DELETE FROM public.reservations WHERE rsv_ord_id=$1", [ids.ride]); }
    const before = (await db.owner.query("SELECT rte_fil_gpx_id FROM public.routes WHERE rte_id=$1", [ids.target])).rows[0].rte_fil_gpx_id;
    const spy = vi.spyOn(audit, "insertRouteUpdate").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(manager, ids.target, { fileId: file.fileId }, file.associationProof)).status).toBe(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT rte_fil_gpx_id FROM public.routes WHERE rte_id=$1", [ids.target])).rows[0].rte_fil_gpx_id).toBe(before);
  });
  it("rechecks reservations after waiting for the route root", async () => {
    const file = await upload(manager, ids.target);
    await db.owner.query("BEGIN"); await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_id=$1 FOR UPDATE", [ids.target]);
    await db.owner.query("INSERT INTO public.reservations(rsv_usr_id,rsv_ord_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent) VALUES ($1,$2,$3,now(),'confirmed',0)", [ids.other, ids.ride, ids.one]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = establishments.lockEstablishment;
    const spy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try { const pending = put(manager, ids.target, { fileId: file.fileId }, file.associationProof); await waitForStarted(started); await db.owner.query("COMMIT"); expect((await pending).status).toBe(409); }
    finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); await db.owner.query("DELETE FROM public.reservations WHERE rsv_ord_id=$1", [ids.ride]); }
  });
  it("rejects a manager after responsibility transfers while waiting", async () => {
    const file = await upload(manager, ids.target);
    await db.owner.query("BEGIN");
    await db.owner.query("UPDATE public.routes SET rte_publication_status='published',rte_est_responsible_id=NULL WHERE rte_id=$1", [ids.target]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = routeRepository.lockManagedRoute;
    const spy = vi.spyOn(routeRepository, "lockManagedRoute").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try { const pending = put(manager, ids.target, { fileId: file.fileId }, file.associationProof); await waitForStarted(started); await db.owner.query("COMMIT"); expect((await pending).status).toBe(403); }
    finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); await db.owner.query("UPDATE public.routes SET rte_publication_status='unpublished',rte_est_responsible_id=$2 WHERE rte_id=$1", [ids.target, ids.one]); }
  });
  it("revalidates a source unlinked during a wait and serializes concurrent replacements", async () => {
    const source = await upload(manager, ids.source);
    expect((await put(manager, ids.source, { fileId: source.fileId }, source.associationProof)).status).toBe(200);
    await db.owner.query("BEGIN"); await db.owner.query("UPDATE public.routes SET rte_fil_gpx_id=NULL WHERE rte_id=$1", [ids.source]);
    let announce; const started = new Promise(resolve => { announce = resolve; }), original = routeRepository.lockManagedRoute;
    const spy = vi.spyOn(routeRepository, "lockManagedRoute").mockImplementation(async (client, id) => { if (id === ids.source) announce(); return original(client, id); });
    try { const pending = put(manager, ids.target, { fileId: source.fileId }); await waitForStarted(started); await db.owner.query("COMMIT"); expect((await pending).status).toBe(422); }
    finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
    const a = await upload(manager, ids.target), b = await upload(manager, ids.target);
    const results = await Promise.all([put(manager, ids.target, { fileId: a.fileId }, a.associationProof), put(manager, ids.target, { fileId: b.fileId }, b.associationProof)]);
    expect(results.map(result => result.status)).toEqual([200, 200]);
    expect([a.fileId, b.fileId]).toContain((await db.owner.query("SELECT rte_fil_gpx_id FROM public.routes WHERE rte_id=$1", [ids.target])).rows[0].rte_fil_gpx_id);
  });
});
