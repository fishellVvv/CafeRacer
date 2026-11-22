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
import * as merchandise from "../src/modules/merchandise/merchandise.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("merchandise image gallery", () => {
  let db, restore, pool, store, app, admin, other, png;
  const ids = {}, users = [], sessions = new Set(), files = [], objects = new Map();
  const marker = `merch-gallery-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia de prueba";
  const secret = randomBytes(48).toString("base64url"), path = () => `/api/v1/admin/merchandise/${ids.product}`;
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  async function csrf(agent) { return (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken; }
  async function put(agent, images) { return agent.put(`${path()}/images`).set("Origin", origin).set("X-CSRF-Token", await csrf(agent)).send({ images }); }
  async function upload() {
    const result = await admin.post("/api/v1/files/uploads").set("Origin", origin).set("X-CSRF-Token", await csrf(admin))
      .field("kind", "image").field("targetType", "merchandise").field("targetId", ids.product)
      .attach("file", png, { filename: "fixture.png", contentType: "image/png" }).expect(201);
    files.push(result.body.fileId); return result.body;
  }
  async function transition(action) { return admin.post(`${path()}/${action}`).set("Origin", origin).set("X-CSRF-Token", await csrf(admin)); }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: { upload: async (path, bytes) => { objects.set(path, Buffer.from(bytes)); return path; } }, fileProofSecret: secret,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    const hash = await hashPassword(password);
    for (const label of ["admin", "other"]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role)
        VALUES ('Test','User','1',$1,$2,true,$3) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash, label === "admin" ? "general_administrator" : null])).rows[0].usr_id;
      users.push(ids[label]);
    }
    ids.product = (await db.owner.query(`INSERT INTO public.merchandise_products(mpr_name,mpr_description,mpr_category,mpr_price_eur)
      VALUES ($1,'test','clothing','12.30') RETURNING mpr_id`, [marker])).rows[0].mpr_id;
    png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
    [admin, other] = await Promise.all([login("admin"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_mpr_id=$1", [ids.product]);
        await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=$1", [ids.product]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=$1", [ids.product]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.clearRequestLimits({ emails: ["admin", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("does not audit unchanged ordered associations or empty galleries", async () => {
    const records = async () => (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_mpr_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [ids.product])).rows;
    expect((await put(admin, [])).status).toBe(200); expect(await records()).toEqual([]);
    const a = await upload(), b = await upload();
    const images = [{ fileId: a.fileId, associationProof: a.associationProof, isPrimary: true, sortOrder: 4 },
      { fileId: b.fileId, associationProof: b.associationProof, isPrimary: false, sortOrder: 1 }];
    const saved = (await put(admin, images)).body.items;
    expect(await records()).toEqual([{ orc_previous_values: { images: [] }, orc_new_values: { images: saved } }]);
    expect((await put(admin, images)).status).toBe(200);
    expect((await put(admin, [...saved].reverse())).body.items).toEqual(saved);
    expect(await records()).toHaveLength(1);
    expect((await put(admin, saved.map(image => ({ ...image, isPrimary: image.fileId === b.fileId })))).status).toBe(200);
    expect(await records()).toHaveLength(2);
    expect((await put(admin, [])).status).toBe(200);
    expect(await records()).toHaveLength(3);
    expect((await put(admin, [])).status).toBe(200); expect(await records()).toHaveLength(3);
  });
  it("supports draft, publication, replacement and withdrawal while preserving file data", async () => {
    expect((await put(admin, [])).body).toEqual({ items: [] });
    const a = await upload(), b = await upload();
    const storedBefore = new Map(objects);
    const entries = [{ fileId: a.fileId, associationProof: a.associationProof, isPrimary: false, sortOrder: 8 },
      { fileId: b.fileId, associationProof: b.associationProof, isPrimary: false, sortOrder: 2 }];
    expect((await put(admin, entries)).status).toBe(200);
    expect((await transition("publish")).status).toBe(422);
    expect((await put(admin, [{ fileId: a.fileId, isPrimary: true, sortOrder: 8 }, { fileId: b.fileId, isPrimary: false, sortOrder: 2 }])).status).toBe(200);
    expect((await transition("publish")).status).toBe(200);
    const expected = [{ fileId: b.fileId, isPrimary: true, sortOrder: 9 }, { fileId: a.fileId, isPrimary: false, sortOrder: 15 }];
    const auditBefore = (await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_mpr_id=$1 AND orc_operation_type='update'", [ids.product])).rows[0].n;
    expect((await put(admin, expected)).body.items).toEqual(expected);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_mpr_id=$1 AND orc_operation_type='update'", [ids.product])).rows[0].n).toBe(auditBefore + 1);
    const detail = (await request(app).get(`/api/v1/merchandise/${ids.product}`).expect(200)).body;
    const managed = (await admin.get(path()).expect(200)).body;
    expect(detail.primaryImageFileId).toBe(b.fileId); expect(detail.images).toEqual(expected);
    expect(managed.primaryImageFileId).toBe(b.fileId); expect(managed.images).toEqual(expected);
    expect((await put(admin, [])).status).toBe(422);
    expect((await put(admin, expected.map(image => ({ ...image, isPrimary: true })))).status).toBe(422);
    const { rows: [{ fil_id: legacyId }] } = await db.owner.query(`INSERT INTO public.files
      (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
      VALUES ('image',$1,'test','application/pdf',1) RETURNING fil_id`, [`${marker}-legacy`]);
    files.push(legacyId);
    const associationProof = createAssociationProof({ userId: ids.admin, fileId: legacyId, kind: "image",
      targetType: "merchandise", targetId: ids.product }, secret);
    expect((await put(admin, [expected[0], { ...expected[1], fileId: legacyId, associationProof }])).status).toBe(422);
    expect((await admin.get(path())).body).toEqual(managed);
    expect((await transition("withdraw")).status).toBe(200);
    expect((await admin.get(path())).body.images).toEqual(expected);
    expect((await put(admin, [])).body).toEqual({ items: [] });
    const rows = (await db.owner.query(`SELECT fil_storage_locator,fil_thumbnail_storage_locator
      FROM public.files WHERE fil_id=ANY($1::bigint[])`, [[a.fileId, b.fileId]])).rows;
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(objects.get(row.fil_storage_locator)).toEqual(storedBefore.get(row.fil_storage_locator));
      expect(objects.get(row.fil_thumbnail_storage_locator)).toEqual(storedBefore.get(row.fil_thumbnail_storage_locator));
    }
  });
  it("checks proofs, types, duplicates, authorization and CSRF", async () => {
    const a = await upload(), entry = { fileId: a.fileId, isPrimary: true, sortOrder: 0, associationProof: a.associationProof };
    for (const [userId, targetId, timestamp] of [[ids.admin, "9223372036854775807", Date.now()], [ids.other, ids.product, Date.now()], [ids.admin, ids.product, Date.now() - 3600000]]) {
      const associationProof = createAssociationProof({ userId, fileId: a.fileId, kind: "image", targetType: "merchandise", targetId }, secret, timestamp);
      expect((await put(admin, [{ ...entry, associationProof }])).status).toBe(422);
    }
    expect((await put(admin, [{ ...entry, associationProof: `${entry.associationProof}x` }])).status).toBe(422);
    expect((await put(admin, [entry, entry])).status).toBe(409);
    const gpx = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes) VALUES ('gpx',$1,'test','application/gpx+xml',1) RETURNING fil_id", [marker + "gpx"])).rows[0].fil_id; files.push(gpx);
    expect((await put(admin, [{ ...entry, fileId: gpx }])).status).toBe(422);
    expect((await put(other, [])).status).toBe(403);
    await admin.put(`${path()}/images`).set("Origin", origin).send({ images: [] }).expect(403);
    await admin.get(`${path()}/images`).expect(404);
  });
  it("rolls back the full gallery when audit fails and handles simultaneous PUTs", async () => {
    const a = await upload(), b = await upload(), entry = image => [{ fileId: image.fileId, isPrimary: true, sortOrder: 0, associationProof: image.associationProof }];
    const before = (await admin.get(path())).body;
    const spy = vi.spyOn(audit, "insertMerchandiseOperation").mockRejectedValueOnce(new Error("audit failure"));
    try { expect((await put(admin, entry(a))).status).toBe(500); } finally { spy.mockRestore(); }
    expect((await admin.get(path())).body).toEqual(before);
    const results = await Promise.all([put(admin, entry(a)), put(admin, entry(b))]);
    expect(results.map(result => result.status)).toEqual([200, 200]);
    const after = (await admin.get(path())).body;
    expect(after.images).toHaveLength(1); expect([a.fileId, b.fileId]).toContain(after.primaryImageFileId);
  });
  it("rechecks published state after waiting for the product lock", async () => {
    const before = (await admin.get(path())).body;
    await db.owner.query("BEGIN");
    await db.owner.query("UPDATE public.merchandise_products SET mpr_publication_status='published' WHERE mpr_id=$1", [ids.product]);
    let announce; const started = new Promise(resolve => { announce = resolve; });
    const original = merchandise.lockProduct;
    const spy = vi.spyOn(merchandise, "lockProduct").mockImplementationOnce(async (client, id) => { announce(); return original(client, id); });
    try {
      const pending = put(admin, []); await started; await db.owner.query("COMMIT");
      expect((await pending).status).toBe(422);
      const actual = (await admin.get(path())).body;
      expect(actual.publicationStatus).toBe("published"); expect(actual.images).toEqual(before.images);
      expect((await request(app).get(`/api/v1/merchandise/${ids.product}`).expect(200)).body.primaryImageFileId).toBe(before.primaryImageFileId);
    } finally { spy.mockRestore(); await db.owner.query("ROLLBACK"); }
  });
});
