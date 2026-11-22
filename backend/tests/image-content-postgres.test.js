import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { logger } from "../src/logging/logger.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("contextual image delivery", () => {
  let db, restore, pool, store, app, admin, manager, other;
  const ids = {}, users = [], files = [], sessions = new Set(), objects = new Map();
  const marker = `image-content-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia";
  const optimized = `uploads/${randomUUID()}`;
  const storage = { read: vi.fn(async locator => {
    const bytes = objects.get(locator);
    return bytes ? new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } }) : null;
  }) };
  const path = (file, type, id) => `/api/v1/images/${file}/content?resourceType=${type}&resourceId=${id}`;
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: storage,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const [name, active] of [["one", true], ["two", false]]) ids[name] = (await db.owner.query(
      "INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',$2,40,-3) RETURNING est_id", [marker + name, active])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "other"]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role,usr_est_managed_id)
        VALUES ('Test','User','1',$1,$2,true,$3,$4) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash,
        label === "admin" ? "general_administrator" : "establishment_manager", label === "admin" ? null : label === "manager" ? ids.one : ids.two])).rows[0].usr_id;
      users.push(ids[label]);
    }
    for (const [label, status, responsibility] of [["routePublic", "published", null], ["routePrivate", "unpublished", ids.one], ["routeRetired", "withdrawn", null]])
      ids[label] = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
        VALUES ($1,'easy','linear',$2,$3,$4) RETURNING rte_id`, [marker + label, status, ids.one, responsibility])).rows[0].rte_id;
    for (const [label, status] of [["eventPublic", "published"], ["eventPrivate", "unpublished"]]) ids[label] = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      VALUES ($1,$2,'test',now()-interval '2 days',now()-interval '1 day','informational',$3,true) RETURNING evt_id`, [ids.one, marker + label, status])).rows[0].evt_id;
    for (const [label, status] of [["ridePublic", "published"], ["ridePrivate", "unpublished"]]) ids[label] = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'test',now()+interval '2 days',now()+interval '3 days',5,0,now(),now()+interval '1 day',$4,false) RETURNING ord_id`, [ids.one, ids.routePrivate, marker + label, status])).rows[0].ord_id;
    for (const status of ["draft", "published", "withdrawn"]) ids[status] = (await db.owner.query(`INSERT INTO public.merchandise_products(mpr_name,mpr_description,mpr_category,mpr_price_eur,mpr_publication_status)
      VALUES ($1,'test','clothing','12.30',$2) RETURNING mpr_id`, [marker + status, status])).rows[0].mpr_id;
    for (const [format, mime] of [["jpeg", "image/jpeg"], ["png", "image/png"], ["webp", "image/webp"]]) {
      const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).toFormat(format).toBuffer();
      const locator = marker + format; objects.set(locator, bytes);
      ids[format] = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height) VALUES ('image',$1,'test',$2,$3,2,2) RETURNING fil_id", [locator, mime, bytes.length])).rows[0].fil_id;
      files.push(ids[format]);
    }
    ids.gpx = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes) VALUES ('gpx',$1,'test','application/gpx+xml',1) RETURNING fil_id", [marker + "gpx"])).rows[0].fil_id; files.push(ids.gpx);
    const large = await sharp({ create: { width: 800, height: 400, channels: 3, background: "red" } }).webp().toBuffer();
    const thumbnail = await sharp(large).resize(640).webp({ quality: 75 }).toBuffer();
    const largePath = `${optimized}/large.webp`, thumbnailPath = `${optimized}/thumbnail.webp`;
    objects.set(largePath, large); objects.set(thumbnailPath, thumbnail);
    ids.optimized = (await db.owner.query(`INSERT INTO public.files
      (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height,
       fil_thumbnail_storage_locator,fil_thumbnail_size_bytes,fil_thumbnail_width,fil_thumbnail_height)
      VALUES ('image',$1,'test','image/webp',$2,800,400,$3,$4,640,320) RETURNING fil_id`,
    [largePath, large.length, thumbnailPath, thumbnail.length])).rows[0].fil_id;
    files.push(ids.optimized);
    for (const est of [ids.one, ids.two]) await db.owner.query("INSERT INTO public.establishment_images(esi_est_id,esi_fil_id,esi_is_primary,esi_sort_order) VALUES ($1,$2,false,0)", [est, ids.png]);
    for (const route of [ids.routePublic, ids.routePrivate, ids.routeRetired]) await db.owner.query("INSERT INTO public.route_images(rti_rte_id,rti_fil_id,rti_is_primary,rti_sort_order) VALUES ($1,$2,false,0)", [route, ids.png]);
    for (const event of [ids.eventPublic, ids.eventPrivate]) {
      for (const [file, order] of [[ids.png, 0], [ids.jpeg, 1], [ids.webp, 2], [ids.gpx, 3], [ids.optimized, 4]])
        await db.owner.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,false,$3)", [event, file, order]);
    }
    for (const ride of [ids.ridePublic, ids.ridePrivate]) await db.owner.query("INSERT INTO public.organized_ride_images(ori_ord_id,ori_fil_id,ori_is_primary,ori_sort_order) VALUES ($1,$2,false,0)", [ride, ids.png]);
    for (const status of ["draft", "published", "withdrawn"]) await db.owner.query("INSERT INTO public.merchandise_product_images(mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,true,0)", [ids[status], ids.png]);
    [admin, manager, other] = await Promise.all([login("admin"), login("manager"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.establishment_images WHERE esi_est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.owner.query("DELETE FROM public.route_images WHERE rti_rte_id=ANY($1::bigint[])", [[ids.routePublic, ids.routePrivate, ids.routeRetired]]);
        await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=ANY($1::bigint[])", [[ids.eventPublic, ids.eventPrivate]]);
        await db.owner.query("DELETE FROM public.organized_ride_images WHERE ori_ord_id=ANY($1::bigint[])", [[ids.ridePublic, ids.ridePrivate]]);
        await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=ANY($1::bigint[])", [[ids.draft, ids.published, ids.withdrawn]]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [[ids.eventPublic, ids.eventPrivate]]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [[ids.ridePublic, ids.ridePrivate]]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [[ids.routePublic, ids.routePrivate, ids.routeRetired]]);
        await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=ANY($1::bigint[])", [[ids.draft, ids.published, ids.withdrawn]]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("keeps the original MIME and bytes for legacy images when either variant is requested", async () => {
    for (const [format, mime] of [["jpeg", "image/jpeg"], ["png", "image/png"], ["webp", "image/webp"]]) {
      const response = await request(app).get(path(ids[format], "event", ids.eventPublic)).expect(200);
      expect(response.headers).toMatchObject({ "content-type": mime, "content-disposition": "inline", "cache-control": "no-store", "x-content-type-options": "nosniff" });
      expect(response.body).toEqual(objects.get(marker + format));
      expect(JSON.stringify(response.headers)).not.toContain(marker);
      const thumbnail = await request(app).get(path(ids[format], "event", ids.eventPublic) + "&variant=thumbnail").expect(200);
      expect(thumbnail.headers["content-type"]).toBe(mime);
      expect(thumbnail.body).toEqual(response.body);
    }
  });
  it("streams the requested optimized WebP and never falls back when its object is missing", async () => {
    const url = path(ids.optimized, "event", ids.eventPublic);
    for (const variant of ["", "&variant=large", "&variant=thumbnail"]) {
      const response = await request(app).get(url + variant).expect(200);
      expect(response.headers).toMatchObject({ "content-type": "image/webp", "content-disposition": "inline",
        "cache-control": "no-store", "x-content-type-options": "nosniff" });
      expect(response.body).toEqual(objects.get(`${optimized}/${variant.endsWith("thumbnail") ? "thumbnail" : "large"}.webp`));
    }
    const reads = storage.read.mock.calls.length;
    await request(app).get(path(ids.optimized, "event", ids.eventPrivate) + "&variant=thumbnail").expect(404);
    await request(app).get(path(ids.optimized, "establishment", ids.one) + "&variant=thumbnail").expect(404);
    expect(storage.read.mock.calls).toHaveLength(reads);
    storage.read.mockResolvedValueOnce(null);
    await request(app).get(url + "&variant=thumbnail").expect(404);
    expect(storage.read.mock.calls).toHaveLength(reads + 1);
    expect(storage.read.mock.lastCall[0]).toBe(`${optimized}/thumbnail.webp`);
  });
  it("serves each public context without session lookup, including cancelled or finished activities", async () => {
    const get = vi.spyOn(store, "get");
    try {
      for (const [type, id] of [["establishment", ids.one], ["route", ids.routePublic], ["event", ids.eventPublic], ["ride", ids.ridePublic], ["merchandise", ids.published]])
        await request(app).get(path(ids.png, type, id)).expect(200);
      expect(get).not.toHaveBeenCalled();
    } finally { get.mockRestore(); }
  });
  it("enforces private contexts and never fetches Blob before authorization", async () => {
    for (const [type, id] of [["establishment", ids.two], ["route", ids.routePrivate], ["route", ids.routeRetired], ["event", ids.eventPrivate], ["ride", ids.ridePrivate], ["merchandise", ids.draft], ["merchandise", ids.withdrawn]]) {
      const before = storage.read.mock.calls.length;
      await request(app).get(path(ids.png, type, id)).expect(404);
      expect(storage.read.mock.calls.length).toBe(before);
      await admin.get(path(ids.png, type, id)).expect(200);
    }
    for (const [type, id] of [["route", ids.routePrivate], ["event", ids.eventPrivate], ["ride", ids.ridePrivate]]) {
      await manager.get(path(ids.png, type, id)).expect(200); await other.get(path(ids.png, type, id)).expect(404);
    }
    await manager.get(path(ids.png, "establishment", ids.two)).expect(404);
    await other.get(path(ids.png, "establishment", ids.two)).expect(200);
    await manager.get(path(ids.png, "merchandise", ids.draft)).expect(404);
    await manager.get(path(ids.png, "route", ids.routeRetired)).expect(404);
  });
  it("rechecks changed visibility and effective permissions on every request", async () => {
    await db.owner.query("UPDATE public.events SET evt_publication_status='withdrawn' WHERE evt_id=$1", [ids.eventPublic]);
    try {
      const url = path(ids.optimized, "event", ids.eventPublic) + "&variant=thumbnail";
      await request(app).get(url).expect(404); await manager.get(url).expect(200);
    }
    finally { await db.owner.query("UPDATE public.events SET evt_publication_status='published' WHERE evt_id=$1", [ids.eventPublic]); }
    await db.owner.query("UPDATE public.routes SET rte_est_responsible_id=NULL WHERE rte_id=$1", [ids.routePrivate]);
    try { await manager.get(path(ids.png, "route", ids.routePrivate)).expect(404); } finally { await db.owner.query("UPDATE public.routes SET rte_est_responsible_id=$2 WHERE rte_id=$1", [ids.routePrivate, ids.one]); }
    await db.owner.query("UPDATE public.users SET usr_est_managed_id=$2 WHERE usr_id=$1", [ids.manager, ids.two]);
    try { await manager.get(path(ids.png, "event", ids.eventPrivate)).expect(404); } finally { await db.owner.query("UPDATE public.users SET usr_est_managed_id=$2 WHERE usr_id=$1", [ids.manager, ids.one]); }
    await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL,usr_est_managed_id=NULL WHERE usr_id=$1", [ids.manager]);
    try { await manager.get(path(ids.png, "event", ids.eventPrivate)).expect(404); } finally { await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$2 WHERE usr_id=$1", [ids.manager, ids.one]); }
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [ids.manager]);
    try { await manager.get(path(ids.png, "event", ids.eventPrivate)).expect(404); } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [ids.manager]); }
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [ids.one]);
    try { await request(app).get(path(ids.png, "establishment", ids.one)).expect(404); await manager.get(path(ids.png, "establishment", ids.one)).expect(200); }
    finally { await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=$1", [ids.one]); }
    await db.owner.query("UPDATE public.http_sessions SET sess=jsonb_set(sess::jsonb,'{authenticatedAt}','0'::jsonb)::json WHERE sess->'user'->>'id'=$1", [ids.manager]);
    await manager.get(path(ids.png, "event", ids.eventPrivate)).expect(404);
  });
  it("rejects unrelated resources, GPX, missing IDs and invalid or repeated parameters", async () => {
    const before = storage.read.mock.calls.length;
    await request(app).get(path(ids.webp, "establishment", ids.one)).expect(404);
    await request(app).get(path(ids.gpx, "event", ids.eventPublic)).expect(404);
    await request(app).get(path("9223372036854775807", "event", ids.eventPublic)).expect(404);
    for (const query of ["", "?resourceType=event", `?resourceType=event&resourceId=${ids.eventPublic}&resourceType=event`, "?resourceType=other&resourceId=1", "?resourceType=event&resourceId=01", "?resourceType=event&resourceId=1&extra=1"])
      await request(app).get(`/api/v1/images/${ids.png}/content${query}`).expect(400);
    await request(app).get(path("01", "event", ids.eventPublic)).expect(400);
    for (const query of ["&variant=", "&variant=original", "&variant=large&variant=thumbnail"])
      await request(app).get(path(ids.optimized, "event", ids.eventPublic) + query).expect(400);
    await request(app).get(`/api/v1/images/%ZZ/content?resourceType=event&resourceId=${ids.eventPublic}`).expect(400);
    expect(storage.read.mock.calls.length).toBe(before);
  });
  it("handles missing objects, provider failure and a stream failing before headers", async () => {
    storage.read.mockResolvedValueOnce(null);
    await request(app).get(path(ids.png, "event", ids.eventPublic)).expect(404);
    const entries = [], log = { info: data => entries.push(data), warn: data => entries.push(data), error: data => entries.push(data) };
    const spy = vi.spyOn(logger, "child").mockReturnValue(log);
    try {
      storage.read.mockRejectedValueOnce(new Error("provider secret locator"));
      const failure = await request(app).get(path(ids.png, "event", ids.eventPublic)).expect(503);
      expect(JSON.stringify(failure.body)).not.toContain("provider secret locator");
      expect(JSON.stringify(entries)).not.toContain("provider secret locator");
      expect(JSON.stringify(entries)).not.toContain(marker);
    } finally { spy.mockRestore(); }
    storage.read.mockResolvedValueOnce(new ReadableStream({ start(controller) { controller.error(new Error("private detail")); } }));
    const streamFailure = await request(app).get(path(ids.png, "event", ids.eventPublic)).expect(503);
    expect(streamFailure.type).toBe("application/problem+json"); expect(JSON.stringify(streamFailure.body)).not.toContain("private detail");
  });
  it("aborts the upstream stream when the client disconnects", async () => {
    let cancelled;
    const cancellation = new Promise(resolve => { cancelled = resolve; });
    storage.read.mockResolvedValueOnce(new ReadableStream({
      start(controller) { controller.enqueue(Buffer.from("first bytes")); },
      pull() { return new Promise(() => {}); },
      cancel() { cancelled(); },
    }));
    const call = request(app).get(path(ids.png, "event", ids.eventPublic)).buffer(false);
    call.on("response", response => { response.once("data", () => response.destroy()); });
    call.end(() => {});
    let timer;
    try {
      await Promise.race([cancellation, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("upstream stream was not cancelled")), 3000); })]);
      expect(storage.read.mock.calls.at(-1)[1].signal.aborted).toBe(true);
    } finally { clearTimeout(timer); call.abort(); }
  });
  it("terminates an interrupted stream after headers instead of sending another body", async () => {
    let upstream;
    storage.read.mockResolvedValueOnce(new ReadableStream({
      start(controller) { upstream = controller; controller.enqueue(Buffer.from("partial")); },
      pull() { return new Promise(() => {}); },
    }));
    const interrupted = new Promise((resolve, reject) => {
      const call = request(app).get(path(ids.png, "event", ids.eventPublic)).buffer(false);
      call.on("response", response => {
        expect(response.status).toBe(200);
        response.once("data", () => upstream.error(new Error("internal provider detail")));
        response.on("error", resolve);
        response.res.on("aborted", resolve);
        response.res.on("error", resolve);
      });
      call.end(error => { if (error && error.code !== "ECONNRESET") reject(error); });
    });
    await interrupted;
  });
});
