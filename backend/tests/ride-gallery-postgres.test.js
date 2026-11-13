import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { createAssociationProof } from "../src/modules/files/association-proof.js";
import * as audit from "../src/modules/audit/audit.repository.js";
import * as establishments from "../src/modules/establishments/establishments.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("organized ride galleries", () => {
  let db, restore, pool, store, app, manager, admin, other, png;
  const ids = {}, users = [], sessions = new Set(), files = [];
  const marker = `ride-gallery-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia de prueba";
  const secret = randomBytes(48).toString("base64url"), path = () => `/api/v1/organized-rides/${ids.ride}/images`;
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  async function csrf(agent) { return (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken; }
  async function put(agent, images) { return agent.put(path()).set("Origin", origin).set("X-CSRF-Token", await csrf(agent)).send({ images }); }
  async function upload() {
    const result = await manager.post("/api/v1/files/uploads").set("Origin", origin).set("X-CSRF-Token", await csrf(manager))
      .field("kind", "image").field("targetType", "ride").field("targetId", ids.ride)
      .attach("file", png, { filename: "fixture.png", contentType: "image/png" }).expect(201);
    files.push(result.body.fileId); return result.body;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: { upload: async path => path }, fileProofSecret: secret,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const label of ["one", "two"]) ids[label] = (await db.owner.query(
      "INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',true,40,-3) RETURNING est_id", [marker + label])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "other"]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role,usr_est_managed_id)
        VALUES ('Test','User','1',$1,$2,true,$3,$4) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash,
        label === "admin" ? "general_administrator" : "establishment_manager", label === "admin" ? null : label === "manager" ? ids.one : ids.two])).rows[0].usr_id;
      users.push(ids[label]);
    }
    for (const label of ["route", "route2"]) ids[label] = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status)
      VALUES ($1,'easy','linear','unpublished') RETURNING rte_id`, [marker + label])).rows[0].rte_id;
    ids.ride = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'test',now()+interval '2 days',now()+interval '3 days',5,0,now(),now()+interval '1 day','unpublished',false) RETURNING ord_id`, [ids.one, ids.route, marker])).rows[0].ord_id;
    png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
    [admin, manager, other] = await Promise.all([login("admin"), login("manager"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_ord_id=$1", [ids.ride]);
        await db.owner.query("DELETE FROM public.organized_ride_images WHERE ori_ord_id=$1", [ids.ride]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=$1", [ids.ride]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [[ids.route, ids.route2]]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("associates, orders, replaces and unlinks without deleting files", async () => {
    const protectedFields = (await db.owner.query(`SELECT ord_est_id,ord_rte_id,ord_starts_at,ord_expected_end_at,ord_meeting_point,ord_capacity,ord_credit_cost
      FROM public.organized_rides WHERE ord_id=$1`, [ids.ride])).rows[0];
    const a = await upload(), b = await upload();
    const images = [{ fileId: a.fileId, associationProof: a.associationProof, isPrimary: true, sortOrder: 8 },
      { fileId: b.fileId, associationProof: b.associationProof, isPrimary: false, sortOrder: 2 }];
    const saved = await put(manager, images); expect(saved.status).toBe(200);
    const auditCount = async () => (await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_ord_id=$1 AND orc_operation_type='update'", [ids.ride])).rows[0].n;
    const recorded = await auditCount();
    expect((await put(manager, [...saved.body.items].reverse())).body).toEqual(saved.body);
    expect(await auditCount()).toBe(recorded);
    expect(saved.body.items).toEqual([{ fileId: b.fileId, isPrimary: false, sortOrder: 2 }, { fileId: a.fileId, isPrimary: true, sortOrder: 8 }]);
    expect((await manager.get(path()).expect(200)).body).toEqual(saved.body);
    await request(app).get(path()).expect(404); await other.get(path()).expect(404);
    await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='published' WHERE ord_id=$1", [ids.ride]);
    try {
      expect((await request(app).get(path()).expect(200)).body).toEqual(saved.body);
      await request(app).get(`/api/v1/routes/${ids.route}`).expect(404);
    } finally { await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='unpublished' WHERE ord_id=$1", [ids.ride]); }
    const reordered = await put(admin, [{ fileId: a.fileId, isPrimary: false, sortOrder: 2 }, { fileId: b.fileId, isPrimary: true, sortOrder: 8 }]);
    expect(reordered.status).toBe(200); expect(reordered.body.items[1]).toMatchObject({ fileId: b.fileId, isPrimary: true });
    expect((await put(manager, [])).body).toEqual({ items: [] });
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files WHERE fil_id=ANY($1::bigint[])", [[a.fileId, b.fileId]])).rows[0].n).toBe(2);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_ord_id=$1", [ids.ride])).rows[0].n).toBe(3);
    expect((await db.owner.query(`SELECT ord_est_id,ord_rte_id,ord_starts_at,ord_expected_end_at,ord_meeting_point,ord_capacity,ord_credit_cost
      FROM public.organized_rides WHERE ord_id=$1`, [ids.ride])).rows[0]).toEqual(protectedFields);
  });
  it("rejects proofs for another kind of resource or another ride and enforces permissions", async () => {
    const image = await upload();
    for (const [targetType, targetId] of [["event", ids.ride], ["ride", "9223372036854775807"]]) {
      const associationProof = createAssociationProof({ userId: ids.manager, fileId: image.fileId, kind: "image", targetType, targetId }, secret);
      expect((await put(manager, [{ fileId: image.fileId, isPrimary: false, sortOrder: 0, associationProof }])).status).toBe(422);
    }
    expect((await put(other, [])).status).toBe(403);
    await manager.put(path()).set("Origin", origin).send({ images: [] }).expect(403);
  });
  it("retries after a route change and rechecks authorization after a change of establishment", async () => {
    const image = await upload(), entry = { fileId: image.fileId, isPrimary: false, sortOrder: 1, associationProof: image.associationProof };
    const original = establishments.lockEstablishment;
    let spy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (client, id) => {
      await db.owner.query("UPDATE public.organized_rides SET ord_rte_id=$2 WHERE ord_id=$1", [ids.ride, ids.route2]);
      return original(client, id);
    });
    try { expect((await put(manager, [entry])).status).toBe(200); } finally { spy.mockRestore(); }
    spy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (client, id) => {
      await db.owner.query("UPDATE public.organized_rides SET ord_est_id=$2 WHERE ord_id=$1", [ids.ride, ids.two]);
      return original(client, id);
    });
    try { expect((await put(manager, [])).status).toBe(403); }
    finally { spy.mockRestore(); await db.owner.query("UPDATE public.organized_rides SET ord_est_id=$2,ord_rte_id=$3 WHERE ord_id=$1", [ids.ride, ids.one, ids.route]); }
    expect((await manager.get(path()).expect(200)).body.items).toHaveLength(1);
  });
  it("rolls back when audit fails and serializes concurrent replacements", async () => {
    const a = await upload(), b = await upload();
    const entry = image => [{ fileId: image.fileId, isPrimary: true, sortOrder: 0, associationProof: image.associationProof }];
    const before = (await manager.get(path())).body;
    const spy = vi.spyOn(audit, "insertRideUpdate").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(manager, entry(a))).status).toBe(500); } finally { spy.mockRestore(); }
    expect((await manager.get(path())).body).toEqual(before);
    const results = await Promise.all([put(manager, entry(a)), put(manager, entry(b))]);
    expect(results.map(result => result.status)).toEqual([200, 200]);
    const gallery = (await manager.get(path())).body.items;
    expect(gallery).toHaveLength(1); expect([a.fileId, b.fileId]).toContain(gallery[0].fileId);
  });
});
