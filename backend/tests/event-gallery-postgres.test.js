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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("event image gallery", () => {
  let db, restore, pool, store, app, admin, manager, other, png;
  const ids = {}, users = [], sessions = new Set(), files = [], origin = "http://localhost:5173";
  const marker = `event-gallery-${randomUUID()}`, password = "clave ficticia de prueba", secret = randomBytes(48).toString("base64url");
  const storage = { upload: async path => path };
  const path = () => `/api/v1/events/${ids.event}/images`;
  async function login(label) {
    const agent = request.agent(app), csrf = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", csrf)
      .send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  async function csrf(agent) { return (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken; }
  async function put(agent, body) { return agent.put(path()).set("Origin", origin).set("X-CSRF-Token", await csrf(agent)).send(body); }
  async function upload(agent) {
    const response = await agent.post("/api/v1/files/uploads").set("Origin", origin).set("X-CSRF-Token", await csrf(agent))
      .field("kind", "image").field("targetType", "event").field("targetId", ids.event)
      .attach("file", png, { filename: "test.png", contentType: "image/png" }).expect(201);
    files.push(response.body.fileId); return response.body;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: storage, fileProofSecret: secret,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const label of ["one", "two"]) ids[label] = (await db.owner.query(
      "INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',true,40,-3) RETURNING est_id", [marker + label])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "other"]) {
      const role = label === "admin" ? "general_administrator" : "establishment_manager";
      const est = label === "admin" ? null : label === "manager" ? ids.one : ids.two;
      ids[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role,usr_est_managed_id)
        VALUES ('Test','User','1',$1,$2,true,$3,$4) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash, role, est])).rows[0].usr_id;
      users.push(ids[label]);
    }
    ids.event = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      VALUES ($1,$2,'test',now()+interval '1 day',now()+interval '2 days','informational','unpublished',false) RETURNING evt_id`, [ids.one, marker])).rows[0].evt_id;
    png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
    [admin, manager, other] = await Promise.all([login("admin"), login("manager"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=$1", [ids.event]);
        await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=$1", [ids.event]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=$1", [ids.event]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);

  it("associates uploaded images, changes order and primary, and retains files when unlinked", async () => {
    const a = await upload(manager), b = await upload(manager);
    const input = [{ fileId: a.fileId, associationProof: a.associationProof, isPrimary: true, sortOrder: 8 },
      { fileId: b.fileId, associationProof: b.associationProof, isPrimary: false, sortOrder: 1 }];
    const created = await put(manager, { images: input });
    const auditCount = async () => (await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_evt_id=$1 AND orc_operation_type='update'", [ids.event])).rows[0].n;
    const recorded = await auditCount();
    expect((await put(manager, { images: [...created.body.items].reverse() })).body).toEqual(created.body);
    expect(await auditCount()).toBe(recorded);
    expect(created.status).toBe(200); expect(created.headers["cache-control"]).toBe("no-store");
    expect(created.body.items).toEqual([{ fileId: b.fileId, isPrimary: false, sortOrder: 1 }, { fileId: a.fileId, isPrimary: true, sortOrder: 8 }]);
    expect((await manager.get(path()).expect(200)).body).toEqual(created.body);
    expect((await admin.get(path()).expect(200)).body).toEqual(created.body);
    await request(app).get(path()).expect(404); await other.get(path()).expect(404);
    await db.owner.query("UPDATE public.events SET evt_publication_status='published' WHERE evt_id=$1", [ids.event]);
    try { expect((await request(app).get(path()).expect(200)).body).toEqual(created.body); }
    finally { await db.owner.query("UPDATE public.events SET evt_publication_status='unpublished' WHERE evt_id=$1", [ids.event]); }
    const changed = await put(admin, { images: [{ fileId: a.fileId, isPrimary: false, sortOrder: 1 }, { fileId: b.fileId, isPrimary: true, sortOrder: 8 }] });
    expect(changed.status).toBe(200);
    expect(changed.body.items[0]).toEqual({ fileId: a.fileId, isPrimary: false, sortOrder: 1 });
    expect((await put(manager, { images: [] })).body).toEqual({ items: [] });
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files WHERE fil_id=ANY($1::bigint[])", [[a.fileId, b.fileId]])).rows[0].n).toBe(2);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_evt_id=$1", [ids.event])).rows[0].n).toBe(3);
  });
  it("checks gallery body, file type and proof legitimacy", async () => {
    const image = await upload(manager), entry = { fileId: image.fileId, isPrimary: true, sortOrder: 0, associationProof: image.associationProof };
    expect((await put(manager, { images: [entry, entry] })).status).toBe(409);
    expect((await put(manager, { images: [entry, { ...entry, fileId: "12345" }] })).status).toBe(422);
    expect((await put(manager, { images: [entry, { ...entry, fileId: "12345", sortOrder: 1 }] })).status).toBe(422);
    expect((await put(manager, { images: [], extra: true })).status).toBe(422);
    for (const proof of [entry.associationProof + "x", createAssociationProof({ userId: ids.manager, fileId: image.fileId, kind: "image", targetType: "event", targetId: "999999" }, secret),
      createAssociationProof({ userId: ids.manager, fileId: image.fileId, kind: "image", targetType: "event", targetId: ids.event }, secret, Date.now() - 3600000)]) {
      expect((await put(manager, { images: [{ ...entry, associationProof: proof }] })).status).toBe(422);
    }
    const gpxId = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes) VALUES ('gpx',$1,'test','application/gpx+xml',1) RETURNING fil_id", [marker + "gpx"])).rows[0].fil_id; files.push(gpxId);
    expect((await put(manager, { images: [{ ...entry, fileId: gpxId }] })).status).toBe(422);
    expect((await put(admin, { images: [entry] })).status).toBe(422);
  });
  it("enforces CSRF and permissions, and exposes published galleries publicly", async () => {
    expect((await put(other, { images: [] })).status).toBe(403);
    await manager.put(path()).set("Origin", origin).send({ images: [] }).expect(403);
    await db.owner.query("UPDATE public.events SET evt_publication_status='published' WHERE evt_id=$1", [ids.event]);
    try { expect((await request(app).get(path()).expect(200)).body).toEqual({ items: [] }); }
    finally { await db.owner.query("UPDATE public.events SET evt_publication_status='unpublished' WHERE evt_id=$1", [ids.event]); }
    await request(app).get("/api/v1/events/9223372036854775807/images").expect(404);
  });
  it("rolls back associations on mandatory audit failure", async () => {
    const image = await upload(manager), spy = vi.spyOn(audit, "insertEventOperation").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(manager, { images: [{ fileId: image.fileId, isPrimary: false, sortOrder: 0, associationProof: image.associationProof }] })).status).toBe(500); }
    finally { spy.mockRestore(); }
    expect((await manager.get(path()).expect(200)).body).toEqual({ items: [] });
  });
  it("serializes concurrent replacements into complete galleries", async () => {
    const a = await upload(manager), b = await upload(manager);
    const left = { images: [{ fileId: a.fileId, isPrimary: true, sortOrder: 0, associationProof: a.associationProof }] };
    const right = { images: [{ fileId: b.fileId, isPrimary: true, sortOrder: 5, associationProof: b.associationProof }] };
    const [one, two] = await Promise.all([put(manager, left), put(manager, right)]);
    expect([one.status, two.status]).toEqual([200, 200]);
    const result = (await manager.get(path()).expect(200)).body.items;
    expect(result.length).toBe(1); expect([a.fileId, b.fileId]).toContain(result[0].fileId);
  });
});
