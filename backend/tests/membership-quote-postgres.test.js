import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R03 / membership queries with isolated PostgreSQL", () => {
  let db, restore, pool, app, store;
  const users = new Map(), sessions = new Set(), requests = [], memberships = [], periods = [];
  const marker = "quote-" + randomUUID(), origin = "http://localhost:5173", password = "contraseña ficticia de membresía 🔑";
  const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
  const ownPath = "/api/v1/memberships/me", path = ownPath + "/quote", endpoint = path + "?plan=semiannual";
  const email = label => `${marker}-${label}@example.test`;
  const tables = ["users", "memberships", "membership_requests", "membership_periods", "credit_accounts", "credit_movements", "operation_records"];
  const sessionRows = async () => (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows;
  const problem = response => {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
    expect(response.headers["set-cookie"]).toBeUndefined();
  };
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return agent;
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    vi.setSystemTime(new Date("2030-10-15T10:00:00Z"));
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store });
    const hash = await hashPassword(password);
    for (const [label, role] of [["initial", null], ["active", "establishment_manager"], ["expired", "general_administrator"]]) {
      const { rows: [row] } = await db.owner.query(`INSERT INTO public.users
        (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_administrative_role)
        VALUES ('Prueba','Membresía','+34 000',$1,$2,$3) RETURNING usr_id`, [email(label), hash, role]);
      users.set(label, row.usr_id);
    }
    for (const label of ["active", "expired"]) {
      const { rows: [row] } = await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [users.get(label)]);
      memberships.push(row.mbr_id);
    }
    // Confirmed period fixtures only; no confirmation or acceptance business operation.
    for (const [label, start, end, confirmed] of [["active", "2030-08-01", "2030-11-01", "2030-08-01T10:00Z"],
      ["active", "2030-11-01", "2031-02-01", "2030-10-01T10:00Z"], ["expired", "2029-10-01", "2030-01-01", "2029-10-01T10:00Z"]]) {
      const { rows: [row] } = await db.owner.query(`INSERT INTO public.membership_requests
        (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
         mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,
         mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
        VALUES ($1,'quarterly','confirmed',$3,$3,$2,1,1,$3,$4,$5,3,27,9,27) RETURNING mrq_id`,
      [users.get(label), users.get("expired"), confirmed, confirmed.slice(0, 10), end]);
      requests.push(row.mrq_id);
      const { rows: [period] } = await db.owner.query(`INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
        VALUES ($1,$2,'quarterly',$3,$4) RETURNING mpe_id`, [memberships[label === "active" ? 0 : 1], row.mrq_id, start, end]);
      periods.push({ id: period.mpe_id, plan: "quarterly", startDate: start, endDate: end });
    }
  });
  beforeEach(() => {
    vi.setSystemTime(new Date("2030-10-15T10:00:00Z"));
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        const ids = [...users.values()];
        const owned = (await db.owner.query("SELECT usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids])).rows;
        expect(owned).toHaveLength(ids.length); expect(owned.every(row => row.usr_email.startsWith(marker))).toBe(true);
        await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=ANY($1::bigint[])", [memberships]);
        await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=ANY($1::bigint[])", [requests]);
        await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=ANY($1::bigint[])", [memberships]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
      }
    } finally { vi.useRealTimers(); restore?.(); await db?.close(); }
  });

  it("quotes only the authenticated owner's real coverage for all three contexts without changing data or sessions", async () => {
    const actors = [];
    for (const label of ["initial", "active", "expired"]) actors.push(await login(label));
    const before = await db.snapshot(tables), stored = await sessionRows();
    for (const [index, agent] of actors.entries()) {
      const response = await agent.get(endpoint).set("X-User-Id", users.get("active")).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ plan: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00",
        referenceDate: "2030-10-15", endDate: index === 1 ? "2031-08-01" : "2031-04-01", estimatedAmountEur: index === 1 ? "48.00" : "44.39" });
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("rejects invalid sessions, inactive actors and invalid, repeated or client-authoritative parameters", async () => {
    for (const target of [endpoint, ownPath]) {
      problem(await request(app).get(target).expect(401));
      problem(await request(app).get(target).set("Cookie", "caferacer.sid=tampered").expect(401));
    }
    const agent = await login("initial"), before = await db.snapshot(tables), stored = await sessionRows();
    for (const query of ["", "?plan=", "?plan=MONTHLY", "?plan=monthly&plan=annual", "?plan[]=monthly",
      "?plan=monthly&referenceDate=2030-10-15", "?plan=monthly&userId=1", "?plan=monthly&totalPriceEur=1.00"]) {
      problem(await agent.get(path + query).expect(400));
    }
    for (const query of ["?plan=semiannual", "?userId=1&userId=2", "?page=1"]) problem(await agent.get(ownPath + query).expect(400));
    try {
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("initial")]);
      for (const target of [endpoint, ownPath]) problem(await agent.get(target).expect(401));
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("initial")]); }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("returns absent, active/future and expired personal memberships with exact period representations and no effects", async () => {
    const actors = [];
    for (const label of ["initial", "active", "expired"]) actors.push(await login(label));
    const before = await db.snapshot(tables), stored = await sessionRows();
    const expected = [null, { id: memberships[0], active: true, currentPeriod: periods[0], latestPeriod: periods[1] },
      { id: memberships[1], active: false, currentPeriod: null, latestPeriod: periods[2] }];
    for (const [index, agent] of actors.entries()) {
      const response = await agent.get(ownPath).set("X-User-Id", users.get("active")).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ membership: expected[index], pendingRequest: null });
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("respects Madrid exclusive ends and consecutive future starts without changing confirmed periods", async () => {
    vi.setSystemTime(new Date("2029-12-31T22:59:59Z"));
    const expired = await login("expired");
    const before = await db.snapshot(tables), stored = await sessionRows();
    expect((await expired.get(ownPath).expect(200)).body.membership)
      .toEqual({ id: memberships[1], active: true, currentPeriod: periods[2], latestPeriod: periods[2] });
    vi.setSystemTime(new Date("2029-12-31T23:00:00Z"));
    expect((await expired.get(ownPath).expect(200)).body.membership)
      .toEqual({ id: memberships[1], active: false, currentPeriod: null, latestPeriod: periods[2] });
    expect(await sessionRows()).toEqual(stored);
    vi.setSystemTime(new Date("2030-10-31T23:00:00Z"));
    const active = await login("active"), renewedSession = await sessionRows();
    expect((await active.get(ownPath).expect(200)).body.membership)
      .toEqual({ id: memberships[0], active: true, currentPeriod: periods[1], latestPeriod: periods[1] });
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(renewedSession);
  });

  it("reads persisted pending conditions and derives acceptance without silently replacing prices, dates or versions", async () => {
    const pending = new Map();
    try {
      for (const [label, requestedAt, referenceDate, endDate, amount, version, acceptedVersion, updatedAt] of [
        ["initial", "2030-10-15T08:00:00Z", "2030-10-15", "2031-04-01", "44.39", 1, 1, null],
        ["active", "2030-10-15T08:00:00Z", "2030-10-15", "2031-08-01", "48.00", 2, 1, "2030-10-15T09:00:00Z"],
        ["expired", "2029-12-15T08:00:00Z", "2029-12-15", "2030-07-01", "48.00", 1, 1, null],
      ]) {
        const { rows: [row] } = await db.owner.query(`INSERT INTO public.membership_requests
          (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_reference_date,mrq_end_date,mrq_estimated_amount_eur,
           mrq_conditions_version,mrq_accepted_version,mrq_conditions_updated_at,mrq_accepted_at,
           mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur)
          VALUES ($1,'semiannual','pending',$2,$3,$4,$5,$6,$7,$8,$2,6,48,8) RETURNING mrq_id`,
        [users.get(label), requestedAt, referenceDate, endDate, amount, version, acceptedVersion, updatedAt]);
        requests.push(row.mrq_id);
        pending.set(label, { id: row.mrq_id, plan: "semiannual", status: "pending", requestedAt: new Date(requestedAt).toISOString(),
          conditionsVersion: version, acceptedVersion, conditionsUpdatedAt: updatedAt ? new Date(updatedAt).toISOString() : null,
          acceptedAt: new Date(requestedAt).toISOString(), conditions: { months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00",
            referenceDate, endDate, estimatedAmountEur: amount }, requiresAcceptance: label !== "initial" });
      }
      // October 15 -> 16 alters a fresh quote but not the conditions already accepted.
      vi.setSystemTime(new Date("2030-10-16T10:00:00Z"));
      const actors = [];
      for (const label of pending.keys()) actors.push([label, await login(label)]);
      let before = await db.snapshot(tables);
      const stored = await sessionRows();
      for (const [label, agent] of actors) {
        const response = await agent.get(ownPath).expect(200).expect("Cache-Control", "no-store");
        expect(response.body.pendingRequest).toEqual(pending.get(label));
        expect(response.body.membership === null).toBe(label === "initial");
        expect(response.headers["set-cookie"]).toBeUndefined();
      }
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
      // The model also permits absent acceptance and absent optional conditions.
      await db.owner.query(`UPDATE public.membership_requests SET mrq_accepted_version=NULL,mrq_accepted_at=NULL,
        mrq_reference_date=NULL,mrq_end_date=NULL,mrq_estimated_amount_eur=NULL WHERE mrq_id=$1`, [pending.get("initial").id]);
      before = await db.snapshot(tables);
      expect((await actors[0][1].get(ownPath).expect(200)).body.pendingRequest).toEqual({ ...pending.get("initial"),
        acceptedVersion: null, acceptedAt: null, conditions: { ...pending.get("initial").conditions,
          referenceDate: null, endDate: null, estimatedAmountEur: null }, requiresAcceptance: true });
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
    } finally { await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=ANY($1::bigint[])", [[...pending.values()].map(row => row.id)]); }
  });
});
