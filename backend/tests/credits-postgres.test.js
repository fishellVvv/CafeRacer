import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

const path = "/api/v1/credits/me", origin = "http://localhost:5173";
const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
const password = "contraseña ficticia de saldo personal 🔑";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R04F01T02 / API-122/123/126 personal balance with isolated PostgreSQL", () => {
  let db, pool, app, store, restore;
  const marker = "balance-" + randomUUID(), users = new Map(), sessions = new Set(), movements = [], records = [];
  async function anonymous() {
    const agent = request.agent(app), response = await agent.get("/api/v1/auth/csrf").expect(200);
    return { agent, token: response.body.csrfToken };
  }
  async function login(label) {
    const context = await anonymous();
    await context.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ email: users.get(label).email, password }).expect(200);
    return context.agent;
  }
  const sessionRows = async () => (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows;
  const problem = response => {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
  };

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store });
    for (const label of ["zero", "funded", "administrator"]) {
      const context = await anonymous(), email = `${marker}-${label}@example.test`;
      const response = await context.agent.post("/api/v1/users").set("Origin", origin).set("X-CSRF-Token", context.token)
        .send({ name: "Prueba", lastName: "Saldo", phone: "+34 000", email, password }).expect(201);
      users.set(label, { id: response.body.id, email });
    }
    // Controlled fixtures only: a recorded, audited increase supplies the nonzero balance.
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("administrator").id]);
      await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager' WHERE usr_id=$1", [users.get("funded").id]);
      const { rows: [account] } = await db.owner.query("UPDATE public.credit_accounts SET cac_balance=1250 WHERE cac_usr_id=$1 RETURNING cac_id", [users.get("funded").id]);
      const { rows: [movement] } = await db.owner.query(`INSERT INTO public.credit_movements
        (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_reason_type,cmv_comment,cmv_origin,cmv_usr_responsible_id,cmv_balance_after)
        VALUES ($1,clock_timestamp(),'admin_increase','credit',$2,1250,'other',$2,'human',$3,1250) RETURNING cmv_id`,
      [account.cac_id, marker, users.get("administrator").id]); movements.push(movement.cmv_id);
      const { rows: [record] } = await db.owner.query(`INSERT INTO public.operation_records
        (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_cmv_id)
        VALUES (clock_timestamp(),'credit_increase','human',$1,$2) RETURNING orc_id`,
      [users.get("administrator").id, movement.cmv_id]); records.push(record.orc_id);
      await db.owner.query("COMMIT");
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
  });
  beforeEach(() => {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        const ids = [...users.values()].map(user => user.id);
        const owned = (await db.owner.query("SELECT usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids])).rows;
        expect(owned).toHaveLength(ids.length); expect(owned.every(user => user.usr_email.startsWith(marker))).toBe(true);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_id=ANY($1::bigint[])", [records]);
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_id=ANY($1::bigint[])", [movements]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        await db.clearRequestLimits({ emails: [...users.values()].map(user => user.email) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it("reads exact zero/nonzero personal balances for active accounts without membership or side effects", async () => {
    const zero = await login("zero"), funded = await login("funded"), administrator = await login("administrator");
    const before = await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"]), stored = await sessionRows();
    expect(before.data.memberships.count).toBe(0);
    for (const [agent, balance] of [[zero, 0], [funded, 1250], [administrator, 0]]) {
      const response = await agent.get(path).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ balance }); expect(typeof response.body.balance).toBe("number");
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
    expect(await sessionRows()).toEqual(stored);
  });

  it("rejects account selectors and unknown/repeated parameters without disclosing another user's balance", async () => {
    const agent = await login("zero"), other = users.get("funded").id;
    const before = await db.snapshot(["credit_accounts", "credit_movements", "operation_records"]);
    for (const query of [`userId=${other}`, `accountId=${other}`, `id=${other}&id=${other}`, "page=1"]) {
      const response = await agent.get(path + "?" + query).expect(400); problem(response);
      expect(response.body.errors[0]).toMatchObject({ source: "query", code: "unknown_field" });
      expect(response.body.balance).toBeUndefined();
    }
    expect((await agent.get(path).set("X-User-Id", other).expect(200)).body).toEqual({ balance: 0 });
    expect(await db.snapshot(["credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
  });

  it("denies missing/tampered authentication and revalidates inactive accounts and obsolete roles", async () => {
    const stored = await sessionRows();
    problem(await request(app).get(path).expect(401));
    problem(await request(app).get(path).set("Cookie", "caferacer.sid=tampered").expect(401));
    expect(await sessionRows()).toEqual(stored);
    for (const change of ["inactive", "role"]) {
      const agent = await login("zero");
      try {
        await db.owner.query("UPDATE public.users SET usr_active=$2,usr_administrative_role=$3 WHERE usr_id=$1",
          [users.get("zero").id, change !== "inactive", change === "role" ? "establishment_manager" : null]);
        problem(await agent.get(path).expect(401));
      } finally {
        await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role=NULL WHERE usr_id=$1", [users.get("zero").id]);
      }
    }
  });

  it("returns 404 for a missing credit account instead of inventing a balance or creating an account", async () => {
    const agent = await login("zero"), userId = users.get("zero").id;
    const { rows: [account] } = await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=$1 RETURNING *", [userId]);
    try {
      problem(await agent.get(path).expect(404));
      expect((await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [userId])).rows).toEqual([]);
    } finally {
      await db.owner.query(`INSERT INTO public.credit_accounts(cac_id,cac_usr_id,cac_balance)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3)`, [account.cac_id, userId, account.cac_balance]);
    }
  });
});
