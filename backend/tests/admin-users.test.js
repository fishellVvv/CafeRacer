import request from "supertest";
import session from "express-session";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "./support/test-app.js";
import { pool } from "../src/db/pool.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { startAuthenticatedLifetime } from "../src/security/session-lifetime.js";

const config = sessionConfiguration({ SESSION_SECRET: "fictitious-admin-secret-".repeat(3), APP_ORIGIN: "http://localhost:5173" });
const context = { id: "1", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const row = { usr_id: "9223372036854775807", usr_name: "Eva", usr_last_name: "Ríos 李", usr_phone: "+34 000",
  usr_email: "eva@example.test", usr_active: false, usr_administrative_role: "establishment_manager",
  usr_est_managed_id: "9007199254740993", usr_password_hash: "private-hash", internal: "private-data" };
const representation = { id: row.usr_id, name: row.usr_name, lastName: row.usr_last_name, phone: row.usr_phone,
  email: row.usr_email, active: false, administrativeRole: row.usr_administrative_role, managedEstablishmentId: row.usr_est_managed_id };
const root = "/api/v1/admin/users";
let app, agent, store, sid, query;
const contents = () => new Promise((resolve, reject) => store.all((error, values) => error ? reject(error) : resolve(values)));
async function setContext(user) {
  const values = await contents();
  startAuthenticatedLifetime(values[sid]); values[sid].user = user;
  await new Promise(resolve => store.set(sid, values[sid], resolve));
}
function problem(response) {
  expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
}

beforeEach(async () => {
  store = new session.MemoryStore();
  // Production uses connect-pg-simple with disableTouch.
  vi.spyOn(store, "touch").mockImplementation((_id, _value, callback) => callback?.());
  app = createTestApp({ sessionConfig: config, sessionStore: store }); agent = request.agent(app);
  await agent.get("/api/v1/auth/csrf").expect(200);
  [sid] = Object.keys(await contents()); await setContext({ ...context });
  query = vi.spyOn(pool, "query").mockImplementation(async sql => ({ rows: sql.includes("SELECT usr_id, usr_name, usr_active")
    ? [{ usr_id: context.id, usr_name: context.name, usr_active: true,
      usr_administrative_role: context.administrativeRole, usr_est_managed_id: context.managedEstablishmentId }]
    : [{ ...row }] }));
});
afterEach(() => store.clear());

describe("R02F03–06 / API-68–70 administrative reads with controlled SQL and Store", () => {
  it("returns only AdminUser, preserves BIGINT strings and does not renew passive sessions", async () => {
    const before = await contents();
    const list = await agent.get(root).expect(200).expect("Cache-Control", "no-store");
    expect(list.body).toEqual({ items: [representation], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    const detail = await agent.get(`${root}/${row.usr_id}`).expect(200);
    expect(detail.body).toEqual(representation);
    expect(detail.headers["set-cookie"]).toBeUndefined(); expect(await contents()).toEqual(before);
    expect(JSON.stringify([list.body, detail.body])).not.toMatch(/private|password|internal/u);
    expect(query.mock.calls[1][1]).toEqual([21, "0"]);
    expect(query.mock.calls.at(-1)[1]).toEqual([row.usr_id]);
  });

  it("paginates using one extra row and accepts the maximum page size and safe page", async () => {
    query.mockResolvedValueOnce({ rows: [{ usr_id: "1", usr_name: "Admin", usr_active: true,
      usr_administrative_role: "general_administrator", usr_est_managed_id: null }] })
      .mockResolvedValueOnce({ rows: [row, row, row] });
    const response = await agent.get(root + "?page=2&pageSize=2").expect(200);
    expect(response.body.items).toHaveLength(2);
    expect(response.body.pagination).toEqual({ page: 2, pageSize: 2, hasNextPage: true });
    expect(query.mock.calls[1][1]).toEqual([3, "2"]);
    await agent.get(root + "?page=9007199254740991&pageSize=100").expect(200);
    expect(query.mock.calls.at(-1)[1]).toEqual([101, "900719925474099000"]);
  });

  it("binds combined filters before pagination and keeps them out of the response metadata", async () => {
    const search = "Eva%_\\";
    const response = await agent.get(root).query({ page: 2, pageSize: 5, search: `  ${search}  `, role: "none", status: "inactive" }).expect(200);
    const [sql, params] = query.mock.calls[1];
    expect(sql).toMatch(/WHERE \(strpos[\s\S]*usr_administrative_role IS NULL AND usr_active = \$4\s+ORDER BY usr_id ASC LIMIT \$1 OFFSET \$2/u);
    expect(sql).not.toContain(search);
    expect(params).toEqual([6, "5", search, false]);
    expect(response.body.pagination).toEqual({ page: 2, pageSize: 5, hasNextPage: false });

    await agent.get(root).query({ role: "establishment_manager", status: "active" }).expect(200);
    expect(query.mock.calls.at(-1)[1]).toEqual([21, "0", "establishment_manager", true]);
  });

  it("rejects unknown, repeated, malformed and out-of-range query parameters before listing", async () => {
    for (const suffix of ["page=0", "page=-1", "page=1.5", "page=1e2", "page=+1", "page=", "page=9007199254740992",
      "pageSize=0", "pageSize=101", "pageSize=20&pageSize=2", "page=1&page=2", "page[]=1", "sort=id",
      "search=", "search=%20", "search=%00", "search=Eva&search=Ana", "search[]=Eva", "role=", "role=admin",
      "role=none&role=general_administrator", "status=", "status=Active", "status=active&status=inactive"]) {
      query.mockClear(); problem(await agent.get(root + "?" + suffix).expect(400));
      expect(query).toHaveBeenCalledOnce();
    }
  });

  it("validates canonical IDs and rejects query selectors; a valid missing ID returns 404", async () => {
    for (const id of ["0", "01", "-1", "+1", "1.5", "1e2", "abc", "9223372036854775808"]) {
      query.mockClear(); problem(await agent.get(`${root}/${id}`).expect(400)); expect(query).toHaveBeenCalledOnce();
    }
    problem(await agent.get(root + "/1?id=2").expect(400));
    query.mockResolvedValueOnce({ rows: [{ usr_id: "1", usr_active: true,
      usr_administrative_role: "general_administrator", usr_est_managed_id: null }] }).mockResolvedValueOnce({ rows: [] });
    problem(await agent.get(root + "/2").expect(404));
  });

  it("denies unauthenticated requests and rejects ordinary users and managers before querying users", async () => {
    const paths = [root, root + "?search=Eva&role=none&status=active", root + "/1"];
    for (const path of paths) {
      problem(await request(app).get(path).expect(401));
      problem(await request(app).get(path).set("Cookie", "caferacer.sid=tampered").expect(401));
    }
    expect(query).not.toHaveBeenCalled();
    for (const role of [null, "establishment_manager"]) {
      const user = { ...context, administrativeRole: role }; await setContext(user);
      query.mockResolvedValue({ rows: [{ usr_id: user.id, usr_active: true,
        usr_administrative_role: role, usr_est_managed_id: null }] });
      for (const path of paths) problem(await agent.get(path).expect(403));
    }
    expect(query.mock.calls.every(([sql]) => !sql.includes("usr_email"))).toBe(true);
  });

  it("public health and establishments never recover sessions, with or without a cookie", async () => {
    const load = vi.spyOn(store, "get"), save = vi.spyOn(store, "set"); query.mockResolvedValue({ rows: [] });
    for (const client of [request(app), agent]) {
      await client.get("/api/v1/health").expect(200);
      const response = await client.get("/api/v1/establishments").expect(200);
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(load).not.toHaveBeenCalled(); expect(save).not.toHaveBeenCalled();
    expect(query.mock.calls.every(([sql]) => !sql.includes("public.users"))).toBe(true);
  });
});
