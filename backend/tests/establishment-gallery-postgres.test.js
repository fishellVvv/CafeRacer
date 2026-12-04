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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("establishment galleries", () => {
  let db, restore, pool, store, app, manager, admin, other, png;
  const ids = {}, users = [], sessions = new Set(), files = [], objects = new Map();
  const marker = `est-gallery-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia de prueba";
  const secret = randomBytes(48).toString("base64url"), path = () => `/api/v1/establishments/${ids.one}/images`;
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
      .field("kind", "image").field("targetType", "establishment").field("targetId", ids.one)
      .attach("file", png, { filename: "fixture.png", contentType: "image/png" }).expect(201);
    files.push(result.body.fileId); return result.body;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: { upload: async (path, bytes) => { objects.set(path, Buffer.from(bytes)); return path; } }, fileProofSecret: secret,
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
    png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
    [admin, manager, other] = await Promise.all([login("admin"), login("manager"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.owner.query("DELETE FROM public.establishment_images WHERE esi_est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("associates uploads, orders and unlinks without deleting metadata or bytes", async () => {
    const a = await upload(), b = await upload();
    const entries = [{ fileId: a.fileId, associationProof: a.associationProof, isPrimary: true, sortOrder: 8 },
      { fileId: b.fileId, associationProof: b.associationProof, isPrimary: false, sortOrder: 2 }];
    const saved = await put(manager, entries); expect(saved.status).toBe(200);
    const auditCount = async () => (await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_est_id=$1 AND orc_operation_type='update'", [ids.one])).rows[0].n;
    const recorded = await auditCount();
    expect((await put(manager, [...saved.body.items].reverse())).body).toEqual(saved.body);
    expect(await auditCount()).toBe(recorded);
    expect(saved.body.items).toEqual([{ fileId: b.fileId, isPrimary: false, sortOrder: 2 }, { fileId: a.fileId, isPrimary: true, sortOrder: 8 }]);
    const beforeSessions = (await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n;
    const get = vi.spyOn(store, "get");
    try {
      const response = await request(app).get(path()).expect(200);
      expect(response.body).toEqual(saved.body); expect(response.headers["set-cookie"]).toBeUndefined(); expect(get).not.toHaveBeenCalled();
      await request(app).get(path()).set("Cookie", "theme=dark").expect(200);
      expect(get).not.toHaveBeenCalled();
    } finally { get.mockRestore(); }
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(beforeSessions);
    const changed = await put(admin, [{ fileId: a.fileId, isPrimary: false, sortOrder: 2 }, { fileId: b.fileId, isPrimary: true, sortOrder: 8 }]);
    expect(changed.status).toBe(200); expect(changed.body.items[1].fileId).toBe(b.fileId);
    const metadataBefore = (await db.owner.query("SELECT * FROM public.files WHERE fil_id=ANY($1::bigint[]) ORDER BY fil_id", [[a.fileId, b.fileId]])).rows;
    expect(metadataBefore).toHaveLength(2);
    const storedBefore = new Map();
    for (const row of metadataBefore) {
      expect(row.fil_mime_type).toBe("image/webp");
      for (const locator of [row.fil_storage_locator, row.fil_thumbnail_storage_locator]) {
        expect(objects.has(locator)).toBe(true);
        const bytes = Buffer.from(objects.get(locator));
        expect((await sharp(bytes).metadata()).format).toBe("webp");
        storedBefore.set(locator, bytes);
      }
    }
    expect((await put(manager, [])).body).toEqual({ items: [] });
    const metadataAfter = (await db.owner.query("SELECT * FROM public.files WHERE fil_id=ANY($1::bigint[]) ORDER BY fil_id", [[a.fileId, b.fileId]])).rows;
    expect(metadataAfter).toEqual(metadataBefore);
    for (const [locator, bytes] of storedBefore) expect(objects.get(locator)).toEqual(bytes);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_est_id=$1 AND orc_operation_type='update'", [ids.one])).rows[0].n).toBe(3);
  });
  it("distinguishes active public and inactive authorized views", async () => {
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [ids.one]);
    try {
      await request(app).get(path()).expect(404); await other.get(path()).expect(404);
      expect((await manager.get(path()).expect(200)).body).toEqual({ items: [] });
      expect((await admin.get(path()).expect(200)).body).toEqual({ items: [] });
      expect((await put(manager, [])).status).toBe(200);
      expect((await put(other, [])).status).toBe(403);
    } finally { await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=$1", [ids.one]); }
    await request(app).get("/api/v1/establishments/9223372036854775807/images").expect(404);
  });
  it("rejects incorrect proofs, duplicate entries and writes without CSRF", async () => {
    const a = await upload(), entry = { fileId: a.fileId, isPrimary: true, sortOrder: 0, associationProof: a.associationProof };
    for (const proof of [entry.associationProof + "x", createAssociationProof({ userId: ids.manager, fileId: a.fileId, kind: "image", targetType: "establishment", targetId: ids.two }, secret),
      createAssociationProof({ userId: ids.manager, fileId: a.fileId, kind: "image", targetType: "establishment", targetId: ids.one }, secret, Date.now() - 3600000)]) {
      expect((await put(manager, [{ ...entry, associationProof: proof }])).status).toBe(422);
    }
    expect((await put(manager, [entry, entry])).status).toBe(409);
    await manager.put(path()).set("Origin", origin).send({ images: [] }).expect(403);
    expect((await put(other, [])).status).toBe(403);
  });
  it("rolls back on audit failure and serializes simultaneous replacements", async () => {
    const a = await upload(), b = await upload(), entry = image => [{ fileId: image.fileId, isPrimary: true, sortOrder: 0, associationProof: image.associationProof }];
    const before = (await manager.get(path())).body;
    const spy = vi.spyOn(audit, "insertEstablishmentUpdate").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(manager, entry(a))).status).toBe(500); } finally { spy.mockRestore(); }
    expect((await manager.get(path())).body).toEqual(before);
    const results = await Promise.all([put(manager, entry(a)), put(manager, entry(b))]);
    expect(results.map(result => result.status)).toEqual([200, 200]);
    const gallery = (await manager.get(path())).body.items;
    expect(gallery).toHaveLength(1); expect([a.fileId, b.fileId]).toContain(gallery[0].fileId);
  });
  it("waits for a concurrent deactivation and uses the committed state", async () => {
    await db.owner.query("BEGIN");
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [ids.one]);
    let announce;
    const started = new Promise(resolve => { announce = resolve; });
    const original = establishments.lockEstablishment;
    const spy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try {
      const pending = put(manager, []);
      await started;
      await db.owner.query("COMMIT");
      expect((await pending).status).toBe(200);
      await request(app).get(path()).expect(404);
      expect((await manager.get(path()).expect(200)).body).toEqual({ items: [] });
    } finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=$1", [ids.one]); }
  });
});
