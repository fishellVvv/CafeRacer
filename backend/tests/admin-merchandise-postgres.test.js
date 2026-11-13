import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-247–252 with isolated PostgreSQL", () => {
  let db, restore, pool, store, app, image, published, withdrawn;
  const marker = `admin-merchandise-${randomUUID()}`, users = new Map(), sessions = new Set(), products = [];
  const origin = "http://localhost:5173", password = "contraseña ficticia 🔑", email = label => `${marker}-${label}@example.test`;
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return agent;
  }
  async function token(agent) { return (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken; }
  async function write(agent, method, path, body) { return agent[method](path).set("Origin", origin).set("X-CSRF-Token", await token(agent)).send(body); }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store); store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    const hash = await hashPassword(password);
    for (const label of ["admin", "user"]) users.set(label, await usersRepository.insertUser(db.owner, { name: "Prueba", lastName: "Catálogo", phone: "+34 000", email: email(label) }, hash));
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    image = (await db.owner.query(`INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
      VALUES ('image',$1,'privado','image/png',123) RETURNING fil_id`, [marker])).rows[0].fil_id;
    for (const status of ["published", "withdrawn"]) {
      const id = (await db.owner.query(`INSERT INTO public.merchandise_products(mpr_name,mpr_description,mpr_category,mpr_price_eur,mpr_publication_status)
        VALUES ($1,'Descripción','clothing','29.90',$2) RETURNING mpr_id`, [marker, status])).rows[0].mpr_id; products.push(id);
      if (status === "published") { published = id; await db.owner.query("INSERT INTO public.merchandise_product_images(mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,true,9)", [id, image]); }
      else withdrawn = id;
    }
  }, 30000);
  afterAll(async () => {
    try { await store?.close(); await pool?.end(); if (db?.before) {
      const created = (await db.owner.query("SELECT orc_mpr_id FROM public.operation_records WHERE orc_usr_responsible_id=ANY($1::bigint[]) AND orc_mpr_id IS NOT NULL", [[...users.values()]])).rows.map(row => row.orc_mpr_id);
      const ids = [...new Set([...products, ...created])];
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_mpr_id=ANY($1::bigint[])", [ids]);
      await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=ANY($1::bigint[])", [ids]);
      await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=ANY($1::bigint[])", [ids]);
      await db.owner.query("DELETE FROM public.files WHERE fil_id=$1", [image]);
      await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
      await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
      await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
      await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
    } } finally { restore?.(); await db?.close(); }
  }, 30000);
  const base = "/api/v1/admin/merchandise";
  it("creates an empty draft, returns eleven fields and updates only supplied values", async () => {
    const admin = await login("admin"), created = await write(admin, "post", base, {});
    expect(created.status).toBe(201); expect(created.headers.location).toBe(`${base}/${created.body.id}`);
    expect(created.headers["cache-control"]).toBe("no-store");
    expect(created.body).toEqual({ id: created.body.id, name: null, description: null, category: null, priceEur: null, sizesDescription: null, coloursDescription: null, featuresDescription: null, publicationStatus: "draft", primaryImageFileId: null, images: [] });
    const id = created.body.id, changed = await write(admin, "patch", `${base}/${id}`, { name: marker, priceEur: "9999999999.99", category: "other" });
    expect(changed.status).toBe(200); expect(changed.body).toMatchObject({ name: marker, priceEur: "9999999999.99", category: "other", description: null });
    expect((await write(admin, "patch", `${base}/${id}`, { name: null })).body).toMatchObject({ name: null, category: "other", priceEur: "9999999999.99" });
    expect((await request(app).get(`/api/v1/merchandise/${id}`)).status).toBe(404);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_mpr_id=$1", [id])).rows[0].n).toBe(3);
  });
  it("audits persisted edits once, including normalized prices and empty valid patches", async () => {
    const admin = await login("admin"), created = await write(admin, "post", base, {}), id = created.body.id;
    const url = `${base}/${id}`;
    const records = async () => (await db.owner.query("SELECT orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_mpr_id=$1 AND orc_operation_type='update' ORDER BY orc_id", [id])).rows;
    const data = { name: "Audit product", priceEur: "00012.30" };
    expect((await write(admin, "patch", url, data)).status).toBe(200);
    expect(await records()).toEqual([{ orc_previous_values: { name: null, priceEur: null }, orc_new_values: { name: data.name, priceEur: "12.30" } }]);
    expect((await write(admin, "patch", url, data)).body.priceEur).toBe("12.30");
    expect((await write(admin, "patch", url, {})).status).toBe(200);
    expect(await records()).toHaveLength(1);
    expect((await write(admin, "patch", url, { ...data, priceEur: "00013.30" })).status).toBe(200);
    expect((await records())[1]).toEqual({ orc_previous_values: { priceEur: "12.30" }, orc_new_values: { priceEur: "13.30" } });
  });
  it("lists all statuses with an optional strict filter and full ordered galleries", async () => {
    const admin = await login("admin");
    const all = await admin.get(base).expect(200).expect("Cache-Control", "no-store");
    expect(all.body.items.map(item => BigInt(item.id))).toEqual([...all.body.items.map(item => BigInt(item.id))].sort((a,b) => a < b ? -1 : a > b ? 1 : 0));
    expect(all.body.items.find(item => item.id === published)).toMatchObject({ priceEur: "29.90", publicationStatus: "published", primaryImageFileId: image, images: [{ fileId: image, isPrimary: true, sortOrder: 9 }] });
    expect(JSON.stringify(all.body)).not.toContain("privado");
    expect((await admin.get(base + "?publicationStatus=withdrawn").expect(200)).body.items.some(item => item.id === withdrawn)).toBe(true);
    for (const suffix of ["?publicationStatus=all", "?publicationStatus=draft&publicationStatus=draft", "?search=x"]) await admin.get(base + suffix).expect(400);
    expect((await admin.get(`${base}/${published}`).expect(200)).body.id).toBe(published);
    await admin.get(`${base}/9223372036854775807`).expect(404); await admin.get(`${base}/01`).expect(400);
  });
  it("validates body types, prices, categories and strict fields", async () => {
    const admin = await login("admin");
    for (const body of [{ priceEur: 29.90 }, { priceEur: "abc" }, { priceEur: "1.00\n" }, { priceEur: "1" }, { priceEur: "0.00" }, { priceEur: "1.999" }, { priceEur: "10000000000.00" }, { category: "unknown" }, { name: "  " }, { publicationStatus: "published" }, { images: [] }]) {
      const response = await write(admin, "post", base, body); expect(response.status).toBe(422); expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    }
  });
  it("protects published fields and permits valid edits while retaining its primary image", async () => {
    const admin = await login("admin");
    await write(admin, "patch", `${base}/${published}`, { name: null }).then(response => expect(response.status).toBe(422));
    const changed = await write(admin, "patch", `${base}/${published}`, { description: "Nueva", priceEur: "0.01" });
    expect(changed.status).toBe(200); expect(changed.body).toMatchObject({ name: marker, description: "Nueva", priceEur: "0.01", primaryImageFileId: image });
    await db.owner.query("UPDATE public.merchandise_product_images SET mpi_is_primary=false WHERE mpi_mpr_id=$1", [published]);
    try { expect((await write(admin, "patch", `${base}/${published}`, { description: "Sin principal" })).status).toBe(422); }
    finally { await db.owner.query("UPDATE public.merchandise_product_images SET mpi_is_primary=true WHERE mpi_mpr_id=$1", [published]); }
  });
  it("requires an active administrator, origin and CSRF", async () => {
    const admin = await login("admin"), user = await login("user");
    await request(app).get(base).expect(401); await user.get(base).expect(403);
    expect((await write(user, "post", base, {})).status).toBe(403);
    await admin.post(base).set("Origin", origin).send({}).expect(403);
    await admin.post(base).set("Origin", "https://evil.example").set("X-CSRF-Token", await token(admin)).send({}).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("admin")]);
    try { await admin.get(base).expect(401); } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("admin")]); }
  });
  it("rolls back create and update when mandatory audit fails", async () => {
    const admin = await login("admin"), audit = vi.spyOn(auditRepository, "insertMerchandiseOperation").mockRejectedValue(new Error("audit failure"));
    try {
      expect((await write(admin, "post", base, { name: marker + " rollback" })).status).toBe(500);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.merchandise_products WHERE mpr_name=$1", [marker + " rollback"])).rows[0].n).toBe(0);
      expect((await write(admin, "patch", `${base}/${withdrawn}`, { name: "No persistir" })).status).toBe(500);
      expect((await db.owner.query("SELECT mpr_name FROM public.merchandise_products WHERE mpr_id=$1", [withdrawn])).rows[0].mpr_name).toBe(marker);
    } finally { audit.mockRestore(); }
  });
  it("publishes, withdraws and republishes a valid draft without changing its identity or gallery", async () => {
    const admin = await login("admin");
    const created = await write(admin, "post", base, { name: marker + " válido", description: "Descripción", category: "other", priceEur: "12.50" });
    const id = created.body.id; expect(created.status).toBe(201);
    // The file and association are database fixtures; no upload or byte validation is exercised.
    await db.owner.query("INSERT INTO public.merchandise_product_images(mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,true,4)", [id, image]);
    const path = `${base}/${id}`, publishedResult = await write(admin, "post", path + "/publish");
    expect(publishedResult.status).toBe(200); expect(publishedResult.headers["cache-control"]).toBe("no-store");
    expect(publishedResult.body).toMatchObject({ id, publicationStatus: "published", primaryImageFileId: image, images: [{ fileId: image, isPrimary: true, sortOrder: 4 }] });
    expect((await request(app).get(`/api/v1/merchandise/${id}`).expect(200)).body.id).toBe(id);
    expect((await write(admin, "post", path + "/publish")).status).toBe(409);
    const retired = await write(admin, "post", path + "/withdraw"); expect(retired.status).toBe(200);
    expect(retired.body).toMatchObject({ id, publicationStatus: "withdrawn", primaryImageFileId: image, images: publishedResult.body.images });
    await request(app).get(`/api/v1/merchandise/${id}`).expect(404);
    expect((await admin.get(path).expect(200)).body).toEqual(retired.body);
    expect((await write(admin, "post", path + "/withdraw")).status).toBe(409);
    const republished = await write(admin, "post", path + "/publish"); expect(republished.status).toBe(200);
    expect(republished.body).toEqual(publishedResult.body); await request(app).get(`/api/v1/merchandise/${id}`).expect(200);
    const audits = (await db.owner.query("SELECT orc_operation_type,orc_previous_values,orc_new_values FROM public.operation_records WHERE orc_mpr_id=$1 AND orc_operation_type IN ('publish','withdraw') ORDER BY orc_id", [id])).rows;
    expect(audits.map(row => row.orc_operation_type)).toEqual(["publish", "withdraw", "publish"]);
    expect(audits[0]).toMatchObject({ orc_previous_values: { publicationStatus: "draft" }, orc_new_values: { publicationStatus: "published" } });
  });
  it("rejects incomplete products and missing or incompatible primary image metadata", async () => {
    const admin = await login("admin"), created = await write(admin, "post", base, {}), id = created.body.id, path = `${base}/${id}`;
    expect((await write(admin, "post", path + "/publish")).status).toBe(422);
    expect((await write(admin, "post", path + "/withdraw")).status).toBe(409);
    expect((await write(admin, "patch", path, { name: marker, description: "Descripción", category: "other", priceEur: "0.01" })).status).toBe(200);
    expect((await write(admin, "post", path + "/publish")).status).toBe(422);
    await db.owner.query("INSERT INTO public.merchandise_product_images(mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,true,1)", [id, image]);
    await db.owner.query("UPDATE public.files SET fil_mime_type='application/pdf' WHERE fil_id=$1", [image]);
    try { expect((await write(admin, "post", path + "/publish")).status).toBe(422); }
    finally { await db.owner.query("UPDATE public.files SET fil_mime_type='image/png' WHERE fil_id=$1", [image]); }
    await db.owner.query("UPDATE public.files SET fil_file_kind='gpx' WHERE fil_id=$1", [image]);
    try { expect((await write(admin, "post", path + "/publish")).status).toBe(422); }
    finally { await db.owner.query("UPDATE public.files SET fil_file_kind='image' WHERE fil_id=$1", [image]); }
    expect((await write(admin, "post", `${base}/${withdrawn}/publish`)).status).toBe(422);
    expect((await admin.get(path).expect(200)).body.publicationStatus).toBe("draft");
  });
  it("enforces permissions, CSRF, strict bodies and invalid identifiers for transitions", async () => {
    const admin = await login("admin"), user = await login("user"), path = `${base}/${published}/withdraw`;
    const anonymous = request.agent(app); expect((await write(anonymous, "post", path)).status).toBe(403);
    expect((await write(user, "post", path)).status).toBe(403);
    await admin.post(path).set("Origin", origin).expect(403);
    await admin.post(path).set("Origin", "https://evil.example").set("X-CSRF-Token", await token(admin)).expect(403);
    expect((await write(admin, "post", path, { ignored: true })).status).toBe(422);
    expect((await write(admin, "post", `${base}/01/publish`)).status).toBe(400);
    expect((await write(admin, "post", `${base}/9223372036854775807/publish`)).status).toBe(404);
  });
  it("rolls back a transition when mandatory audit fails", async () => {
    const admin = await login("admin"), audit = vi.spyOn(auditRepository, "insertMerchandisePublication").mockRejectedValue(new Error("audit failure"));
    try {
      expect((await write(admin, "post", `${base}/${published}/withdraw`)).status).toBe(500);
      expect((await db.owner.query("SELECT mpr_publication_status FROM public.merchandise_products WHERE mpr_id=$1", [published])).rows[0].mpr_publication_status).toBe("published");
      await request(app).get(`/api/v1/merchandise/${published}`).expect(200);
    } finally { audit.mockRestore(); }
  });

});
