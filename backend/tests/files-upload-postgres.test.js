import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { verifyAssociationProof } from "../src/modules/files/association-proof.js";
import * as filesRepository from "../src/modules/files/files.repository.js";
import { logger } from "../src/logging/logger.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("private file uploads with PostgreSQL", () => {
  let db, restore, pool, store, app, image, gpx, admin, manager, other, user;
  const users = [], sessions = new Set(), files = [], objects = new Map(), ids = {};
  const marker = `upload-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia de prueba";
  const proofSecret = randomBytes(48).toString("base64url");
  const storage = { upload: vi.fn(async (path, bytes) => { objects.set(path, Buffer.from(bytes)); return path; }) };
  async function login(label) {
    const agent = request.agent(app);
    const csrf = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", csrf)
      .send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  async function upload(agent, type, id, { kind = "image", bytes = image, mime = "image/png" } = {}) {
    const csrf = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    return agent.post("/api/v1/files/uploads").set("Origin", origin).set("X-CSRF-Token", csrf)
      .field("kind", kind).field("targetType", type).field("targetId", id)
      .attach("file", bytes, { filename: kind === "gpx" ? "route.gpx" : "image.png", contentType: mime });
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const originalSet = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); originalSet(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: storage, fileProofSecret: proofSecret,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const label of ["one", "two"]) {
      ids[label] = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',true,40,-3) RETURNING est_id", [marker + label])).rows[0].est_id;
    }
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "other", "user"]) {
      const role = label === "admin" ? "general_administrator" : ["manager", "other"].includes(label) ? "establishment_manager" : null;
      const est = label === "manager" ? ids.one : label === "other" ? ids.two : null;
      const row = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role,usr_est_managed_id)
        VALUES ('Test','User','1',$1,$2,true,$3,$4) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash, role, est])).rows[0];
      ids[label] = row.usr_id; users.push(row.usr_id);
    }
    ids.route = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [marker, ids.one])).rows[0].rte_id;
    ids.event = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      VALUES ($1,$2,'test',now()+interval '1 day',now()+interval '2 days','informational','unpublished',false) RETURNING evt_id`, [ids.one, marker])).rows[0].evt_id;
    ids.ride = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'test',now()+interval '2 days',now()+interval '3 days',5,0,now(),now()+interval '1 day','unpublished',false) RETURNING ord_id`, [ids.one, ids.route, marker])).rows[0].ord_id;
    ids.merchandise = (await db.owner.query("INSERT INTO public.merchandise_products DEFAULT VALUES RETURNING mpr_id")).rows[0].mpr_id;
    image = await sharp({ create: { width: 2, height: 3, channels: 3, background: "red" } }).png().toBuffer();
    gpx = Buffer.from('<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="test"/>');
    [admin, manager, other, user] = await Promise.all([login("admin"), login("manager"), login("other"), login("user")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=$1", [ids.ride]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=$1", [ids.event]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [ids.route]);
        await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=$1", [ids.merchandise]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "other", "user"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);

  it("stores validated images and GPX, returns a bound proof and never associates files", async () => {
    for (const [kind, bytes, mime] of [["image", image, "image/png"], ["gpx", gpx, "application/gpx+xml"]]) {
      const previousCount = objects.size;
      const response = await upload(manager, "route", ids.route, { kind, bytes, mime });
      expect(response.status).toBe(201); expect(response.headers["cache-control"]).toBe("no-store");
      expect(Object.keys(response.body).sort()).toEqual(["associationProof", "fileId", "height", "kind", "mimeType", "originalName", "sizeBytes", "width"].sort());
      const { fileId, associationProof } = response.body; files.push(fileId);
      expect(verifyAssociationProof(associationProof, { userId: ids.manager, fileId, kind, targetType: "route", targetId: ids.route }, proofSecret)).toBe(true);
      const row = (await db.owner.query("SELECT * FROM public.files WHERE fil_id=$1", [fileId])).rows[0];
      expect(JSON.stringify(response.body)).not.toContain(row.fil_storage_locator);
      const stored = objects.get(row.fil_storage_locator);
      expect(row.fil_size_bytes).toBe(String(stored.length));
      if (kind === "image") {
        const thumbnail = objects.get(row.fil_thumbnail_storage_locator);
        expect(objects.size).toBe(previousCount + 2);
        expect(stored).not.toEqual(bytes);
        expect(response.body).toMatchObject({ mimeType: "image/webp", width: 2, height: 3, sizeBytes: String(stored.length) });
        expect(await sharp(stored).metadata()).toMatchObject({ format: "webp", width: row.fil_width, height: row.fil_height });
        expect(await sharp(thumbnail).metadata()).toMatchObject({ format: "webp", width: row.fil_thumbnail_width, height: row.fil_thumbnail_height });
        expect(row.fil_thumbnail_size_bytes).toBe(String(thumbnail.length));
        expect(JSON.stringify(response.body)).not.toContain(row.fil_thumbnail_storage_locator);
      } else {
        expect(objects.size).toBe(previousCount + 1);
        expect(stored).toEqual(bytes);
        expect(response.body).toMatchObject({ mimeType: mime, width: null, height: null, sizeBytes: String(bytes.length) });
        expect(row.fil_thumbnail_storage_locator).toBeNull();
      }
    }
    expect((await db.owner.query("SELECT rte_fil_gpx_id FROM public.routes WHERE rte_id=$1", [ids.route])).rows[0].rte_fil_gpx_id).toBeNull();
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.route_images")).rows[0].n).toBe(0);
  });
  it("checks all five resource types and role scopes before storage", async () => {
    for (const [type, id] of [["establishment", ids.one], ["route", ids.route], ["event", ids.event], ["ride", ids.ride], ["merchandise", ids.merchandise]]) {
      const response = await upload(admin, type, id); expect(response.status).toBe(201); files.push(response.body.fileId);
      if (type !== "merchandise") { const managed = await upload(manager, type, id); expect(managed.status).toBe(201); files.push(managed.body.fileId); }
      const beforeDenied = storage.upload.mock.calls.length;
      expect((await upload(other, type, id)).status).toBe(403);
      expect((await upload(user, type, id)).status).toBe(403);
      expect(storage.upload.mock.calls.length).toBe(beforeDenied);
    }
    const count = storage.upload.mock.calls.length;
    expect((await upload(admin, "event", "9223372036854775807")).status).toBe(404);
    expect(storage.upload.mock.calls.length).toBe(count);
  });
  it("enforces session, origin, CSRF and input validation", async () => {
    const anonymous = request.agent(app);
    expect((await upload(anonymous, "route", ids.route)).status).toBe(401);
    await admin.post("/api/v1/files/uploads").set("Origin", origin).expect(403);
    const csrf = (await admin.get("/api/v1/auth/csrf")).body.csrfToken;
    await admin.post("/api/v1/files/uploads").set("Origin", "https://example.invalid").set("X-CSRF-Token", csrf).expect(403);
    expect((await upload(admin, "route", ids.route, { bytes: Buffer.from("not an image") })).status).toBe(415);
    await admin.post("/api/v1/files/uploads").set("Origin", origin).set("X-CSRF-Token", csrf).field("kind", "image").expect(422);
  });
  it("uses the current route responsibility and rejects inactive accounts", async () => {
    await db.owner.query("UPDATE public.routes SET rte_est_responsible_id=NULL WHERE rte_id=$1", [ids.route]);
    try {
      const count = storage.upload.mock.calls.length;
      expect((await upload(manager, "route", ids.route)).status).toBe(403);
      expect(storage.upload.mock.calls.length).toBe(count);
      const result = await upload(admin, "route", ids.route); expect(result.status).toBe(201); files.push(result.body.fileId);
    } finally { await db.owner.query("UPDATE public.routes SET rte_est_responsible_id=$2 WHERE rte_id=$1", [ids.route, ids.one]); }
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [ids.user]);
    try { expect((await upload(user, "event", ids.event)).status).toBe(401); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [ids.user]); }
  });
  it("handles storage failure and database rollback after storage", async () => {
    const before = (await db.owner.query("SELECT count(*)::int AS n FROM public.files")).rows[0].n;
    storage.upload.mockRejectedValueOnce(new Error("private provider details"));
    const failed = await upload(admin, "route", ids.route); expect(failed.status).toBe(503); expect(JSON.stringify(failed.body)).not.toContain("private provider details");
    const beforePartial = objects.size;
    storage.upload.mockImplementationOnce(async (path, bytes) => { objects.set(path, bytes); return path; })
      .mockRejectedValueOnce(new Error("thumbnail provider failure"));
    const partial = await upload(admin, "route", ids.route);
    expect(partial.status).toBe(503);
    expect(partial.body).not.toHaveProperty("fileId");
    expect(objects.size).toBe(beforePartial + 1);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files")).rows[0].n).toBe(before);
    const spy = vi.spyOn(filesRepository, "insertFile").mockRejectedValueOnce(new Error("database failure"));
    const log = vi.spyOn(logger, "warn"), previousObjects = objects.size;
    try {
      expect((await upload(admin, "route", ids.route)).status).toBe(500);
      expect(objects.size).toBe(previousObjects + 2);
      expect(log).toHaveBeenCalledWith({ event: "files.upload.possible_orphan" });
    } finally { spy.mockRestore(); log.mockRestore(); }
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files")).rows[0].n).toBe(before);
  });
  it("revalidates the actor after storage before committing metadata", async () => {
    const before = (await db.owner.query("SELECT count(*)::int AS n FROM public.files")).rows[0].n;
    storage.upload.mockImplementationOnce(async path => {
      objects.set(path, image);
      await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL,usr_est_managed_id=NULL WHERE usr_id=$1", [ids.manager]);
      return path;
    });
    try { expect((await upload(manager, "route", ids.route)).status).toBe(401); }
    finally { await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$2 WHERE usr_id=$1", [ids.manager, ids.one]); }
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files")).rows[0].n).toBe(before);
  });
  it("rejects a session invalidated while the file is being stored", async () => {
    const before = (await db.owner.query("SELECT count(*)::int AS n FROM public.files")).rows[0].n;
    storage.upload.mockImplementationOnce(async path => {
      objects.set(path, image);
      await db.owner.query("DELETE FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [ids.admin]);
      return path;
    });
    expect((await upload(admin, "route", ids.route)).status).toBe(401);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.files")).rows[0].n).toBe(before);
  });
});
