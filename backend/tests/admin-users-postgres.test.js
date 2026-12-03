import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I02.4 / API-68–70 with isolated PostgreSQL 18", () => {
  let db, pool, app, store, restore;
  const users = new Map(), sessions = new Set();
  const marker = "admin-read-" + randomUUID(), origin = "http://localhost:5173";
  const password = "contraseña ficticia de pruebas 🔑";
  const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
  const root = "/api/v1/admin/users";
  const email = label => `${marker}-${label}@example.test`;
  const sid = cookie => decodeURIComponent(cookie.split("=")[1]).slice(2).split(".")[0];
  const adminUser = row => ({ id: row.usr_id, name: row.usr_name, lastName: row.usr_last_name,
    phone: row.usr_phone, email: row.usr_email, active: row.usr_active,
    administrativeRole: row.usr_administrative_role, managedEstablishmentId: row.usr_est_managed_id });

  async function login(label = "admin") {
    const agent = request.agent(app);
    const token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    const response = await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: email(label), password }).expect(200);
    return { agent, cookie: response.headers["set-cookie"][0].split(";")[0] };
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js");
    const { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool);
    const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store });
    const hash = await hashPassword(password);
    for (const label of ["admin", "registered", "manager", "inactive", ...Array.from({ length: 17 }, (_, i) => "filler-" + i), "bigint"]) {
      const role = label === "admin" ? "general_administrator" : label === "manager" ? "establishment_manager" : null;
      // The explicit BIGINT fixture does not advance or reset the identity sequence.
      const { rows: [row] } = await db.owner.query(`INSERT INTO public.users
        (usr_id,usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_active,usr_administrative_role)
        OVERRIDING SYSTEM VALUE VALUES (${label === "bigint" ? "9223372036854775807" : "DEFAULT"},$1,$2,$3,$4,$5,$6,$7)
        RETURNING usr_id,usr_name,usr_last_name,usr_phone,usr_email,usr_active,usr_administrative_role,usr_est_managed_id`,
      [label === "filler-0" ? "Prueba %_\\ literal" : "Prueba " + label, "Ríos 李", "+34 000", email(label), hash, label !== "inactive", role]);
      users.set(label, row);
    }
  });

  it("searches case-insensitively by name, surname, full name and email with literal punctuation", async () => {
    trackSessions();
    const { agent } = await login();
    for (const [search, label] of [
      ["a BiGiN", "bigint"],
      ["RÍOS 李", null],
      ["prUEBa BiGiNt rÍOs", "bigint"],
      [email("manager").slice(5).toUpperCase(), "manager"],
      ["%_\\", "filler-0"],
    ]) {
      const { body } = await agent.get(root).query({ search, pageSize: 100 }).expect(200);
      if (label) expect(body.items).toEqual([adminUser(users.get(label))]);
      else expect(body.items.map(user => user.id)).toEqual([...users.values()].map(row => row.usr_id));
    }
    const unmatched = await agent.get(root).query({ search: "%never%_\\" }).expect(200);
    expect(unmatched.body.items).toEqual([]);
  });

  it("combines roles, states and search before paging in ascending ID order", async () => {
    trackSessions();
    const { agent } = await login();
    const filters = { search: marker, role: "none", status: "active", pageSize: 2 };
    const filtered = [...users.values()].filter(row => row.usr_administrative_role === null && row.usr_active).map(adminUser);
    for (const page of [1, 2, Math.ceil(filtered.length / 2)]) {
      const { body } = await agent.get(root).query({ ...filters, page }).expect(200);
      expect(body).toEqual({
        items: filtered.slice((page - 1) * 2, page * 2),
        pagination: { page, pageSize: 2, hasNextPage: page * 2 < filtered.length },
      });
    }
    for (const [role, status, label] of [
      ["none", "inactive", "inactive"],
      ["establishment_manager", "active", "manager"],
      ["general_administrator", "active", "admin"],
    ]) {
      const { body } = await agent.get(root).query({ search: marker, role, status }).expect(200);
      expect(body.items).toEqual([adminUser(users.get(label))]);
    }
    const { body } = await agent.get(root).query({ search: marker, role: "establishment_manager", status: "inactive" }).expect(200);
    expect(body.items).toEqual([]);
  });

  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        const ids = [...users.values()].map(row => row.usr_id);
        const { rows } = await db.owner.query("SELECT usr_id,usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        expect(rows).toHaveLength(ids.length);
        expect(rows.every(row => row.usr_email.startsWith(marker + "-"))).toBe(true);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) });
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  // Track authenticated inserts as well as the anonymous Store.set path.
  function trackSessions() {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
  }

  it("a general administrator lists active/inactive users in ID order and reads exact AdminUser details", async () => {
    trackSessions();
    const context = await login();
    const stored = (await db.owner.query("SELECT sess,expire FROM public.http_sessions WHERE sid=$1", [sid(context.cookie)])).rows[0];
    const sorted = [...users.values()].sort((a, b) => BigInt(a.usr_id) < BigInt(b.usr_id) ? -1 : 1).map(adminUser);
    const first = await context.agent.get(root).expect(200).expect("Cache-Control", "no-store");
    expect(first.body).toEqual({ items: sorted.slice(0, 20), pagination: { page: 1, pageSize: 20, hasNextPage: true } });
    const second = await context.agent.get(root + "?page=2").expect(200);
    expect(second.body).toEqual({ items: sorted.slice(20), pagination: { page: 2, pageSize: 20, hasNextPage: false } });
    const all = await context.agent.get(root + "?pageSize=100").expect(200);
    expect(all.body.items).toEqual(sorted); expect(all.body.pagination.hasNextPage).toBe(false);
    expect((await context.agent.get(root + "?page=3").expect(200)).body)
      .toEqual({ items: [], pagination: { page: 3, pageSize: 20, hasNextPage: false } });
    for (const label of ["inactive", "manager", "bigint"]) {
      const detail = await context.agent.get(`${root}/${users.get(label).usr_id}`).expect(200).expect("Cache-Control", "no-store");
      expect(detail.body).toEqual(adminUser(users.get(label)));
      expect(detail.headers["set-cookie"]).toBeUndefined();
    }
    expect(JSON.stringify(all.body)).not.toMatch(/password|hash|token|credit|membership|usr_/u);
    expect(JSON.stringify(all.body)).not.toContain(password);
    expect((await db.owner.query("SELECT sess,expire FROM public.http_sessions WHERE sid=$1", [sid(context.cookie)])).rows[0]).toEqual(stored);
    await context.agent.get(root + "/9223372036854775806").expect(404).expect("Content-Type", /application\/problem\+json/u);
    await context.agent.get(root + "/01").expect(400);
    await context.agent.get(root + "?pageSize=101").expect(400);
  });

  it("returns 401 without valid authentication and 403 for registered users and unassigned managers", async () => {
    trackSessions();
    for (const path of [root, `${root}/${users.get("admin").usr_id}`]) {
      await request(app).get(path).expect(401).expect("Content-Type", /application\/problem\+json/u);
      await request(app).get(path).set("Cookie", "caferacer.sid=tampered").expect(401);
    }
    for (const label of ["registered", "manager"]) {
      const { agent } = await login(label);
      for (const path of [root, `${root}/${users.get("admin").usr_id}`]) {
        await agent.get(path).expect(403).expect("Content-Type", /application\/problem\+json/u);
      }
    }
  });

  it("revalidates active state and role against PostgreSQL even while the old session remains stored", async () => {
    trackSessions();
    for (const change of ["inactive", "demotion"]) {
      const context = await login();
      try {
        await db.owner.query("UPDATE public.users SET usr_active=$2,usr_administrative_role=$3 WHERE usr_id=$1",
          [users.get("admin").usr_id, change !== "inactive", change === "demotion" ? "establishment_manager" : "general_administrator"]);
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [sid(context.cookie)])).rows).toHaveLength(1);
        for (const path of [root, `${root}/${users.get("registered").usr_id}`]) await context.agent.get(path).expect(401);
      } finally {
        await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin").usr_id]);
      }
    }
    const context = await login("registered");
    try {
      await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("registered").usr_id]);
      await context.agent.get(root).expect(401); // A promotion never silently upgrades the old session.
    } finally { await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL WHERE usr_id=$1", [users.get("registered").usr_id]); }
  });

  it("public health and establishments bypass session recovery and leave session storage unchanged", async () => {
    trackSessions();
    const context = await login(), load = vi.spyOn(store, "get");
    const before = (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows;
    for (const client of [request(app), context.agent]) {
      const health = await client.get("/api/v1/health").expect(200);
      const establishments = await client.get("/api/v1/establishments").expect(200);
      expect(health.headers["set-cookie"]).toBeUndefined(); expect(establishments.headers["set-cookie"]).toBeUndefined();
    }
    expect(load).not.toHaveBeenCalled();
    expect((await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows).toEqual(before);
  });
});
