// @vitest-environment node
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { preview } from "vite";
import { chromium } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { installTestEnvironment } from "../../../backend/tests/support/postgres-target.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-30 / Preview, Chrome, Express and PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin, typeId;
  const users = new Map(), venues = [], sessions = new Set(), types = [], blocks = [], marker = `if30-${randomUUID()}`;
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
    api = httpServer(); api.listen(0, "127.0.0.1"); await once(api, "listening");
    vite = await preview({ root: repoPath("frontend"), configFile: repoPath("frontend/vite.config.js"), logLevel: "silent",
      preview: { host: "127.0.0.1", port: 0, strictPort: true, proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } } });
    origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    const { createApp } = await import("../../../backend/src/app.js"), { createSessionStore } = await import("../../../backend/src/security/sessions.js");
    const { sessionConfiguration } = await import("../../../backend/src/security/session-config.js");
    store = createSessionStore(pool);
    const app = createApp({ sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }), sessionPool: pool, sessionStore: store });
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
  it("verifica administración y publicación con Express y PostgreSQL reales", async () => {
    const context = await browser.newContext(), page = await context.newPage(), errors = [], posts = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error" && !/409/u.test(message.text())) errors.push(message.text()); });
    page.on("request", request => { if (request.method() === "POST" && /\/publish$/u.test(request.url())) posts.push(request.url()); });
    const name = marker + " central", localName = marker + " local";
    try {
      const localId = (await db.owner.query(`INSERT INTO public.routes (rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id) VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [localName, venues[0]])).rows[0].rte_id;
      for (const [order, role] of [[1,"departure"],[5,"arrival"]]) await db.owner.query("INSERT INTO public.route_points (rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude) VALUES ($1,$2,$3,40,-3)", [localId,order,role]);
      await enter(page, "admin", "/admin/rutas"); await page.getByRole("button", { name: `Ver ruta ${localName}` }).waitFor();
      await page.getByRole("button", { name: "Crear ruta", exact: true }).click();
      const creation = page.getByRole("dialog", { name: "Crear ruta", exact: true });
      await creation.getByLabel("Nombre", { exact: true }).fill(name); await page.getByLabel("Dificultad", { exact: true }).selectOption("easy");
      await page.getByLabel("Tipo de recorrido", { exact: true }).selectOption("linear"); await creation.getByRole("button", { name: "Guardar", exact: true }).click();
      await page.getByText("Ruta creada.").waitFor();
      const centralId = (await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_name=$1 AND rte_est_origin_id IS NULL AND rte_est_responsible_id IS NULL AND rte_publication_status='unpublished'", [name])).rows[0].rte_id;
      await page.getByRole("button", { name: "Publicar" }).click(); await page.getByRole("button", { name: "Confirmar publicación" }).click();
      await page.getByText(/ruta está incompleta/u).waitFor();
      await page.locator("#edit-route-shortDescription").fill("Texto temporal");
      await page.getByRole("button", { name: "Guardar", exact: true }).click(); await page.getByText("Cambios guardados.").waitFor();
      await page.locator("#edit-route-shortDescription").fill("");
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect.poll(async () => (await db.owner.query("SELECT rte_short_description FROM public.routes WHERE rte_id=$1", [centralId])).rows[0].rte_short_description).toBeNull();
      await page.getByRole("button", { name: "Editar recorrido" }).click();
      const pointsEditor = page.getByRole("dialog", { name: "Editar recorrido" });
      for (const index of [1, 2, 3]) {
        await pointsEditor.getByRole("button", { name: "Añadir punto" }).click();
        await pointsEditor.getByLabel(`Latitud del punto ${index}`).fill("40");
        await pointsEditor.getByLabel(`Longitud del punto ${index}`).fill("-3");
      }
      for (const width of [1440,390]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(await page.getByRole("button", { name: "Bajar punto 1" }).isVisible()).toBe(true);
      }
      await pointsEditor.getByRole("button", { name: "Guardar", exact: true }).click(); await page.getByText("Recorrido guardado.").waitFor();
      const pointIds = (await db.owner.query("SELECT rpt_id FROM public.route_points WHERE rpt_rte_id=$1 ORDER BY rpt_sort_order", [centralId])).rows.map(row => row.rpt_id); expect(pointIds).toHaveLength(3);
      await page.getByRole("button", { name: "Bajar punto 1" }).click(); await pointsEditor.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect.poll(async () => (await db.owner.query("SELECT rpt_id FROM public.route_points WHERE rpt_rte_id=$1 ORDER BY rpt_sort_order", [centralId])).rows[0].rpt_id).toBe(pointIds[1]);
      await pointsEditor.getByRole("button", { name: "Cerrar ventana" }).click();
      await page.reload(); await page.getByRole("button", { name: `Ver ruta ${name}` }).click();
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.route_points WHERE rpt_rte_id=$1", [centralId])).rows[0].n).toBe(3);
      await page.locator("#edit-route-name").fill(name + " cambio");
      expect(await page.getByRole("button", { name: "Publicar" }).isDisabled()).toBe(true);
      await page.locator('a[href="/admin/usuarios"]').first().evaluate(link => link.click()); await page.getByRole("alertdialog").waitFor();
      await page.getByRole("button", { name: "Seguir editando" }).click();
      page.once("dialog", dialog => dialog.accept()); await page.getByRole("dialog", { name, exact: true }).getByRole("button", { name: "Cerrar ventana" }).click();
      await page.getByRole("button", { name: `Ver ruta ${localName}` }).click();
      for (const width of [1440,390]) {
        await page.setViewportSize({ width, height: 900 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.keyboard.press("Tab"); const publishButton = page.getByRole("button", { name: "Publicar" }); await publishButton.focus();
        expect(await publishButton.evaluate(element => element === document.activeElement && element.matches(":focus-visible"))).toBe(true);
        await page.keyboard.press("Enter"); await page.getByText(/transfiere permanentemente/u).waitFor();
        await page.getByRole("button", { name: "Cancelar" }).click();
      }
      await page.getByRole("button", { name: "Publicar" }).click(); await page.getByText(/transfiere permanentemente/u).waitFor();
      const count = posts.length; await page.getByRole("button", { name: "Cancelar" }).click(); expect(posts.length).toBe(count);
      await page.getByRole("button", { name: "Publicar" }).click(); await page.getByRole("button", { name: "Confirmar publicación" }).click();
      await page.getByText("Ruta publicada.").waitFor();
      expect((await db.owner.query("SELECT rte_publication_status,rte_est_origin_id,rte_est_responsible_id FROM public.routes WHERE rte_id=$1", [localId])).rows[0]).toEqual({ rte_publication_status: "published", rte_est_origin_id: venues[0], rte_est_responsible_id: null });
      expect((await (await context.request.get(origin + "/api/v1/routes")).json()).items.some(item => item.id === localId)).toBe(true);
      await page.getByRole("button", { name: "Retirar" }).click(); await page.getByRole("button", { name: "Confirmar retirada" }).click(); await page.getByText("Ruta retirada del catálogo.").waitFor();
      expect((await (await context.request.get(origin + "/api/v1/routes")).json()).items.some(item => item.id === localId)).toBe(false);
      await page.getByRole("button", { name: "Publicar" }).click(); await page.getByRole("button", { name: "Confirmar publicación" }).click();
      await expect.poll(async () => (await db.owner.query("SELECT rte_publication_status FROM public.routes WHERE rte_id=$1", [localId])).rows[0].rte_publication_status).toBe("published");
      expect((await db.owner.query("SELECT rte_est_responsible_id FROM public.routes WHERE rte_id=$1", [localId])).rows[0].rte_est_responsible_id).toBeNull();
      await page.getByRole("dialog", { name: localName, exact: true }).getByRole("button", { name: "Cerrar ventana" }).click();
      await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await page.getByRole("button", { name: "Cerrar sesión" }).click(); await page.getByText("Sesión cerrada.").waitFor();
      await enter(page, "manager", `/gestion/establecimientos/${venues[0]}/rutas`); await page.getByRole("button", { name: `Ver ruta ${localName}` }).click();
      const localDetail = page.getByRole("dialog", { name: "Gestión de ruta", exact: true });
      await localDetail.getByText("Administración central", { exact: true }).waitFor();
      expect(await localDetail.getByRole("button", { name: "Editar recorrido" }).count()).toBe(0);
      await page.goto(origin + "/admin/rutas"); await page.getByText(/Acceso denegado/u).waitFor();
      expect((await context.request.get(origin + "/api/v1/admin/routes")).status()).toBe(403);
      await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await page.getByRole("button", { name: "Cerrar sesión" }).click(); await page.getByText("Sesión cerrada.").waitFor();
      await enter(page, "ordinary", "/cuenta"); await page.goto(origin + "/admin/rutas"); await page.getByText(/Acceso denegado/u).waitFor();
      expect((await context.request.get(origin + "/api/v1/admin/routes")).status()).toBe(403);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60000);
});
