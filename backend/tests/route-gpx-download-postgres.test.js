import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("protected GPX downloads", () => {
  let db, restore, pool, store, app, member, manager, admin, other;
  const ids = {}, users = [], files = [], memberships = [], requests = [], sessions = new Set(), objects = new Map();
  const marker = `gpx-download-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia";
  const storage = { read: vi.fn(async locator => {
    const bytes = objects.get(locator);
    return bytes ? new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } }) : null;
  }) };
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: `${marker}-${label}@example.test`, password }).expect(200);
    return agent;
  }
  async function grant(label) {
    const membership = (await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [ids[label]])).rows[0].mbr_id; memberships.push(membership);
    const mrq = (await db.owner.query(`INSERT INTO public.membership_requests(mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
      mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
      VALUES ($1,'monthly','confirmed','2020-01-01T12:00Z','2020-01-01T12:00Z',$2,1,1,'2020-01-01T12:00Z','2020-01-01','2020-02-01',1,10,10,10) RETURNING mrq_id`, [ids[label], ids.admin])).rows[0].mrq_id; requests.push(mrq);
    ids[`${label}Period`] = (await db.owner.query(`INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
      VALUES ($1,$2,'monthly',(clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date-1,(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')+interval '1 month')::date) RETURNING mpe_id`, [membership, mrq])).rows[0].mpe_id;
  }
  const direct = id => `/api/v1/routes/${id}/gpx`, ride = id => `/api/v1/organized-rides/${id}/route/gpx`;
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, fileStorage: storage,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (const name of ["one", "two"]) ids[name] = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',true,40,-3) RETURNING est_id", [marker + name])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const label of ["admin", "manager", "member", "other"]) {
      ids[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role,usr_est_managed_id)
        VALUES ('Test','User','1',$1,$2,true,$3,$4) RETURNING usr_id`, [`${marker}-${label}@example.test`, hash,
        label === "admin" ? "general_administrator" : label === "manager" ? "establishment_manager" : null, label === "manager" ? ids.one : null])).rows[0].usr_id;
      users.push(ids[label]);
    }
    const body = Buffer.from('<gpx version="1.1" creator="fixture"/>');
    for (const label of ["gpx1", "gpx2"]) {
      const locator = marker + label; objects.set(locator, label === "gpx1" ? body : Buffer.from("segundo GPX"));
      ids[label] = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes) VALUES ('gpx',$1,'../../unsafe.gpx','application/gpx+xml',30) RETURNING fil_id", [locator])).rows[0].fil_id; files.push(ids[label]);
    }
    ids.image = (await db.owner.query("INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height) VALUES ('image',$1,'test','image/png',1,1,1) RETURNING fil_id", [marker + "image"])).rows[0].fil_id; files.push(ids.image);
    for (const [name, status, file] of [["public", "published", ids.gpx1], ["private", "unpublished", ids.gpx1], ["withdrawn", "withdrawn", ids.gpx1], ["empty", "published", null], ["wrong", "published", ids.image], ["alternative", "unpublished", ids.gpx2]])
      ids[name] = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_fil_gpx_id) VALUES ($1,'easy','linear',$2,$3) RETURNING rte_id", [marker + name, status, file])).rows[0].rte_id;
    for (const [name, status, est] of [["ridePublic", "published", ids.one], ["ridePrivate", "unpublished", ids.one], ["rideOther", "withdrawn", ids.two]])
      ids[name] = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
        VALUES ($1,$2,$3,'test',now()-interval '2 days',now()-interval '1 day',5,0,now()-interval '4 days',now()-interval '3 days',$4,true) RETURNING ord_id`, [est, ids.private, marker + name, status])).rows[0].ord_id;
    await grant("member");
    [admin, manager, member, other] = await Promise.all([login("admin"), login("manager"), login("member"), login("other")]);
  }, 30000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [[ids.ridePublic, ids.ridePrivate, ids.rideOther]]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [[ids.public, ids.private, ids.withdrawn, ids.empty, ids.wrong, ids.alternative]]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
        await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=ANY($1::bigint[])", [memberships]);
        await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=ANY($1::bigint[])", [memberships]);
        await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=ANY($1::bigint[])", [requests]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], users]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [[ids.one, ids.two]]);
        await db.clearRequestLimits({ emails: ["admin", "manager", "member", "other"].map(label => `${marker}-${label}@example.test`) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("enforces direct membership and the general administrator exception", async () => {
    const response = await member.get(direct(ids.public)).expect(200);
    expect(response.headers).toMatchObject({ "content-type": "application/gpx+xml", "content-disposition": 'attachment; filename="ruta.gpx"', "cache-control": "no-store", "x-content-type-options": "nosniff" });
    expect(response.text).toBe(objects.get(marker + "gpx1").toString());
    await request(app).get(direct(ids.public)).expect(401); await other.get(direct(ids.public)).expect(403); await manager.get(direct(ids.public)).expect(403);
    for (const id of [ids.public, ids.private, ids.withdrawn]) await admin.get(direct(id)).expect(200);
    for (const id of [ids.private, ids.withdrawn]) await member.get(direct(id)).expect(404);
    for (const id of [ids.empty, ids.wrong, "9223372036854775807"]) await admin.get(direct(id)).expect(404);
    expect(JSON.stringify(response.headers)).not.toContain(marker);
  });
  it("downloads from an accessible ride without a reservation even when its route is private", async () => {
    await member.get(ride(ids.ridePublic)).expect(200); await member.get(direct(ids.private)).expect(404);
    await admin.get(ride(ids.ridePublic)).expect(403); await manager.get(ride(ids.ridePublic)).expect(403);
    await member.get(ride(ids.ridePrivate)).expect(404); await member.get(ride(ids.rideOther)).expect(404);
    await grant("manager"); await manager.get(ride(ids.ridePrivate)).expect(200); await manager.get(ride(ids.rideOther)).expect(404);
    await grant("admin"); await admin.get(ride(ids.ridePrivate)).expect(200);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.reservations WHERE rsv_ord_id=ANY($1::bigint[])", [[ids.ridePublic, ids.ridePrivate]])).rows[0].n).toBe(0);
  });
  it("revalidates the currently associated route, GPX, membership and account", async () => {
    await db.owner.query("UPDATE public.organized_rides SET ord_rte_id=$2 WHERE ord_id=$1", [ids.ridePublic, ids.alternative]);
    expect((await member.get(ride(ids.ridePublic)).expect(200)).text).toBe("segundo GPX");
    await db.owner.query("UPDATE public.routes SET rte_fil_gpx_id=$2 WHERE rte_id=$1", [ids.public, ids.gpx2]);
    expect((await member.get(direct(ids.public)).expect(200)).text).toBe("segundo GPX");
    await db.owner.query("UPDATE public.membership_periods SET mpe_start_date=(clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date WHERE mpe_id=$1", [ids.memberPeriod]);
    await member.get(direct(ids.public)).expect(200);
    await db.owner.query(`UPDATE public.membership_periods SET mpe_start_date=(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')-interval '1 month')::date,
      mpe_end_date=date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date WHERE mpe_id=$1`, [ids.memberPeriod]);
    await member.get(direct(ids.public)).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [ids.manager]);
    await manager.get(ride(ids.ridePrivate)).expect(401);
  });
  it("validates IDs and queries and never reads storage when unauthorized", async () => {
    const before = storage.read.mock.calls.length;
    await admin.get(direct("01")).expect(400); await admin.get(`${direct(ids.public)}?extra=1`).expect(400);
    await admin.get(`/api/v1/organized-rides/%ZZ/route/gpx`).expect(400);
    await other.get(ride(ids.ridePublic)).expect(403); await request(app).get(ride(ids.ridePublic)).expect(401);
    expect(storage.read.mock.calls.length).toBe(before);
  });
  it("handles missing and failing storage, and cancels on client disconnect", async () => {
    storage.read.mockResolvedValueOnce(null); await admin.get(direct(ids.public)).expect(404);
    storage.read.mockRejectedValueOnce(new Error("private provider detail"));
    const failure = await admin.get(direct(ids.public)).expect(503); expect(JSON.stringify(failure.body)).not.toContain("private provider detail");
    storage.read.mockResolvedValueOnce(new ReadableStream({ start(controller) { controller.error(new Error("stream error")); } }));
    await admin.get(direct(ids.public)).expect(503);
    let cancelled; const done = new Promise(resolve => { cancelled = resolve; });
    storage.read.mockResolvedValueOnce(new ReadableStream({ start(controller) { controller.enqueue(Buffer.from("partial")); }, pull() { return new Promise(() => {}); }, cancel() { cancelled(); } }));
    const call = admin.get(direct(ids.public)).buffer(false); call.on("response", response => response.once("data", () => response.destroy())); call.end(() => {});
    let timer;
    try { await Promise.race([done, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("stream not cancelled")), 3000); })]); expect(storage.read.mock.calls.at(-1)[1].signal.aborted).toBe(true); }
    finally { clearTimeout(timer); call.abort(); }
  });
  it("terminates an upstream failure after headers without writing another response", async () => {
    let upstream;
    storage.read.mockResolvedValueOnce(new ReadableStream({ start(controller) { upstream = controller; controller.enqueue(Buffer.from("partial")); }, pull() { return new Promise(() => {}); } }));
    const interrupted = new Promise((resolve, reject) => {
      const call = admin.get(direct(ids.public)).buffer(false);
      call.on("response", response => {
        expect(response.status).toBe(200);
        response.once("data", () => upstream.error(new Error("private failure")));
        response.on("error", resolve); response.res.on("aborted", resolve); response.res.on("error", resolve);
      });
      call.end(error => { if (error && error.code !== "ECONNRESET") reject(error); });
    });
    await interrupted;
  });
});
