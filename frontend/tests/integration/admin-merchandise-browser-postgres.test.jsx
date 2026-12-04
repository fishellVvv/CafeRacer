// @vitest-environment node
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { preview } from "vite";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { installTestEnvironment } from "../../../backend/tests/support/postgres-target.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-31 / Preview, Chrome, Express and PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin, typeId, fileId, fixtureId;
  const users = new Map(), venues = [], sessions = new Set(), types = [], blocks = [], marker = `if31-${randomUUID()}`;
  const oldLogLevel = process.env.LOG_LEVEL, password = "contraseña ficticia gestión 🔑";
  const email = label => `${marker}-${label}@example.test`;
  const names = ["Gestión Centro", "Gestión Norte"];

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    expect(db.identity.version).toMatch(/^18\.6(?:\D|$)/u);
    restore = installTestEnvironment(db.config.app); process.env.LOG_LEVEL = "silent";
    ({ pool } = await import("../../../backend/src/db/pool.js"));
    const { hashPassword } = await import("../../../backend/src/security/passwords.js"), hash = await hashPassword(password);
    for (const name of names) {
      const id = (await db.owner.query(`INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude,est_opening_hours)
        VALUES ($1,'Dirección de prueba',true,40,-3,'Horario inicial') RETURNING est_id`, [marker + " " + name])).rows[0].est_id;
      venues.push(id); await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id,cac_balance) VALUES ($1,17)", [id]);
    }
    typeId = (await db.owner.query("INSERT INTO public.service_types(stp_name) VALUES ($1) RETURNING stp_id", [marker + " Taller"])).rows[0].stp_id; types.push(typeId);
    types.push((await db.owner.query("INSERT INTO public.service_types(stp_name) VALUES ($1) RETURNING stp_id", [marker + " Cafetería"])).rows[0].stp_id);
    for (const id of venues) await db.owner.query(`INSERT INTO public.establishment_services(esv_est_id,esv_stp_id,esv_name,esv_description,esv_available)
      VALUES ($1,$2,'Foso','Descripción persistida',true)`, [id, typeId]);
    for (const label of ["manager", "admin", "unassigned", "ordinary"]) {
      const id = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ($1,'Prueba','+34 000',$2,$3) RETURNING usr_id`, [label, email(label), hash])).rows[0].usr_id;
      users.set(label, id); await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id) VALUES ($1)", [id]);
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [venues[0], users.get("manager")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [venues[1], users.get("unassigned")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    const photo = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
    fileId = (await db.owner.query(`INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height)
      VALUES ('image',$1,'fixture.png','image/png',$2,2,2) RETURNING fil_id`, [marker, photo.length])).rows[0].fil_id;
    fixtureId = (await db.owner.query(`INSERT INTO public.merchandise_products(mpr_name,mpr_description,mpr_category,mpr_price_eur,mpr_publication_status)
      VALUES ($1,'Producto de prueba','other','19.90','published') RETURNING mpr_id`, [marker + " taza"])).rows[0].mpr_id;
    await db.owner.query("INSERT INTO public.merchandise_product_images(mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,true,1)", [fixtureId, fileId]);
    api = httpServer(); api.listen(0, "127.0.0.1"); await once(api, "listening");
    vite = await preview({ root: repoPath("frontend"), configFile: repoPath("frontend/vite.config.js"), logLevel: "silent",
      preview: { host: "127.0.0.1", port: 0, strictPort: true, proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } } });
    origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    const { createApp } = await import("../../../backend/src/app.js"), { createSessionStore } = await import("../../../backend/src/security/sessions.js");
    const { sessionConfiguration } = await import("../../../backend/src/security/session-config.js");
    store = createSessionStore(pool);
    const app = createApp({ sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }),
      sessionPool: pool, sessionStore: store, fileStorage: { read: async locator => locator === marker ? new Blob([photo]).stream() : null } });
    api.on("request", (req, res) => { res.on("finish", () => { if (req.sessionID) sessions.add(req.sessionID); }); app(req, res); });
    browser = await chromium.launch({ channel: "chrome", headless: true });
  }, 30000);

  afterAll(async () => {
    try {
      await browser?.close(); if (vite) await new Promise(resolve => vite.httpServer.close(resolve)); if (api) await new Promise(resolve => api.close(resolve));
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        const created = (await db.owner.query("SELECT est_id FROM public.establishments WHERE est_trade_name LIKE $1", [marker + "%"])).rows.map(row => row.est_id);
        const ids = [...new Set([...venues, ...created])];
        const products = (await db.owner.query("SELECT mpr_id FROM public.merchandise_products WHERE mpr_name LIKE $1", [marker + "%"])).rows.map(row => row.mpr_id);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_mpr_id=ANY($1::bigint[])", [products]);
        await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=ANY($1::bigint[])", [products]);
        await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=ANY($1::bigint[])", [products]);
        if (fileId) await db.owner.query("DELETE FROM public.files WHERE fil_id=$1", [fileId]);
        const eventIds = (await db.owner.query("SELECT evt_id FROM public.events WHERE evt_title LIKE $1", [marker + "%"])).rows.map(row => row.evt_id);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [eventIds]);
        const routes = (await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_name LIKE $1", [marker + "%"])).rows.map(row => row.rte_id);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_rte_id=ANY($1::bigint[])", [routes]);
        await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=ANY($1::bigint[])", [routes]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [routes]);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_est_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.establishment_services WHERE esv_est_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=ANY($2::bigint[])", [[...users.values()], ids]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.service_types WHERE stp_id=ANY($1::bigint[])", [types]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email), actorIds: [...users.values()] }); await db.verifyRestored();
      }
    } finally { restore?.(); if (oldLogLevel === undefined) delete process.env.LOG_LEVEL; else process.env.LOG_LEVEL = oldLogLevel; await db?.close(); }
  }, 30000);

  async function enter(page, label, path) {
    await page.goto(origin + path); await page.getByRole("heading", { name: "Iniciar sesión", exact: true }).waitFor();
    await page.getByLabel("Correo electrónico", { exact: true }).fill(email(label));
    await page.getByLabel("Contraseña", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click(); await page.waitForURL(origin + path);
  }
  it("verifica IF-31 con administrador, catálogo público y PostgreSQL reales", async () => {
    const context = await browser.newContext(), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    const path = "/admin/merchandising", draftName = marker + " borrador", fixtureName = marker + " taza";
    try {
      await enter(page, "admin", path);
      await page.getByRole("button", { name: "Crear producto", exact: true }).click(); await page.getByLabel("Nombre", { exact: true }).fill(draftName);
      await page.getByRole("button", { name: "Guardar", exact: true }).click(); await page.getByText("Producto guardado.").waitFor();
      const draft = (await db.owner.query("SELECT mpr_id,mpr_publication_status FROM public.merchandise_products WHERE mpr_name=$1", [draftName])).rows[0];
      expect(draft.mpr_publication_status).toBe("draft");
      expect(await page.getByRole("button", { name: "Publicar", exact: true }).isDisabled()).toBe(true);
      await page.getByRole("button", { name: "Editar", exact: true }).click(); await page.getByLabel("Descripción", { exact: true }).fill("Edición integrada");
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect.poll(async () => (await db.owner.query("SELECT mpr_description FROM public.merchandise_products WHERE mpr_id=$1", [draft.mpr_id])).rows[0].mpr_description).toBe("Edición integrada");
      await page.getByRole("dialog", { name: draftName, exact: true }).getByRole("button", { name: "Cerrar ventana" }).click();
      await page.getByRole("button", { name: `Ver producto ${fixtureName}` }).click();
      await page.getByRole("button", { name: "Retirar", exact: true }).click(); await page.getByRole("dialog", { name: "Confirmar retirada" }).getByRole("button", { name: "Confirmar retirada" }).click();
      await page.getByText("Producto retirado.").waitFor();
      await page.goto(origin + "/merchandising"); await page.getByRole("heading", { name: "Catálogo" }).waitFor();
      await expect.poll(() => page.getByRole("link", { name: `Ver producto: ${fixtureName}` }).count()).toBe(0);
      await page.goto(origin + path); await page.getByRole("button", { name: `Ver producto ${fixtureName}` }).click();
      await page.getByRole("button", { name: "Publicar", exact: true }).click(); await page.getByRole("dialog", { name: "Confirmar publicación" }).getByRole("button", { name: "Confirmar publicación" }).click();
      await page.getByText("Producto publicado.").waitFor();
      const product = (await db.owner.query("SELECT mpr_publication_status FROM public.merchandise_products WHERE mpr_id=$1", [fixtureId])).rows[0];
      expect(product.mpr_publication_status).toBe("published");
      await page.goto(origin + "/merchandising"); await page.getByRole("link", { name: `Ver producto: ${fixtureName}` }).waitFor();
      await page.getByRole("link", { name: `Ver producto: ${fixtureName}` }).locator("img").evaluate(image => image.decode());
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60000);
});
