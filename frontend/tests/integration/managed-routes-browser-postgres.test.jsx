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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-22 / Preview, Chrome, Express and PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin, typeId;
  const users = new Map(), venues = [], sessions = new Set(), types = [], blocks = [], marker = `if22-${randomUUID()}`;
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
  it("verifica creación, edición, puntos y protección del borrador con backend real", async () => {
    const context = await browser.newContext(), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    const path = `/gestion/establecimientos/${venues[0]}/rutas`, name = marker + " Ruta";
    try {
      await enter(page, "manager", path); await page.getByLabel("Nombre", { exact: true }).fill(name);
      await page.getByLabel("Dificultad", { exact: true }).selectOption("easy"); await page.getByLabel("Tipo de recorrido", { exact: true }).selectOption("circular");
      await page.getByRole("button", { name: "Crear ruta" }).click(); await page.getByText("Ruta creada.").waitFor();
      const id = (await db.owner.query("SELECT rte_id FROM public.routes WHERE rte_name=$1", [name])).rows[0].rte_id;
      const saved = (await db.owner.query("SELECT rte_publication_status,rte_est_origin_id,rte_est_responsible_id FROM public.routes WHERE rte_id=$1", [id])).rows[0];
      expect(saved).toEqual({ rte_publication_status: "unpublished", rte_est_origin_id: venues[0], rte_est_responsible_id: venues[0] });
      await page.getByRole("button", { name: "Editar datos generales" }).click();
      await page.locator("#edit-route-shortDescription").fill("Descripción de prueba"); await page.getByRole("button", { name: "Guardar cambios" }).click();
      await page.getByText("Cambios guardados.").waitFor();
      await page.getByRole("button", { name: "Editar recorrido" }).click();
      for (const [position, role] of [[1,"departure"],[2,"intermediate"],[3,"arrival"]]) {
        await page.getByRole("button", { name: "Añadir punto" }).click(); const group = page.getByRole("group", { name: `Punto ${position} · Nuevo` });
        await group.getByLabel("Función").selectOption(role); await group.getByLabel("Latitud").fill("40"); await group.getByLabel("Longitud").fill("-3");
      }
      await page.getByRole("button", { name: "Guardar recorrido" }).click(); await page.getByText("Recorrido guardado.").waitFor();
      const before = (await db.owner.query("SELECT rpt_id,rpt_sort_order FROM public.route_points WHERE rpt_rte_id=$1 ORDER BY rpt_sort_order", [id])).rows;
      expect(before).toHaveLength(3); await page.getByRole("button", { name: "Bajar punto 1" }).click();
      await page.getByRole("button", { name: "Guardar recorrido" }).click();
      await expect.poll(async () => (await db.owner.query("SELECT rpt_id FROM public.route_points WHERE rpt_rte_id=$1 ORDER BY rpt_sort_order", [id])).rows[0].rpt_id).toBe(before[1].rpt_id);
      const firstEdit = page.getByRole("group", { name: new RegExp(`ID ${before[1].rpt_id}$`, "u") });
      await firstEdit.getByLabel("Nombre").fill("Modificado");
      await page.getByRole("button", { name: "Eliminar punto 3" }).click();
      await page.getByRole("button", { name: "Guardar recorrido" }).click();
      await expect.poll(async () => (await db.owner.query("SELECT count(*)::int AS n FROM public.route_points WHERE rpt_rte_id=$1", [id])).rows[0].n).toBe(2);
      expect((await db.owner.query("SELECT rpt_name FROM public.route_points WHERE rpt_id=$1", [before[1].rpt_id])).rows[0].rpt_name).toBe("Modificado");
      await page.reload(); await page.getByRole("button", { name: `Ver ruta ${name}` }).click();
      await page.getByRole("button", { name: "Editar datos generales" }).click();
      await page.locator("#edit-route-shortDescription").fill(""); await page.getByRole("button", { name: "Guardar cambios" }).click();
      await expect.poll(async () => (await db.owner.query("SELECT rte_short_description FROM public.routes WHERE rte_id=$1", [id])).rows[0].rte_short_description).toBeNull();
      await page.getByRole("button", { name: "Editar recorrido" }).click();
      await page.getByRole("button", { name: "Editar datos generales" }).click();
      await page.locator("#edit-route-shortDescription").fill("Borrador simultáneo");
      const concurrentPoint = page.getByRole("group", { name: new RegExp(`ID ${before[1].rpt_id}$`, "u") });
      await concurrentPoint.getByLabel("Latitud").fill("91");
      await page.getByRole("button", { name: "Comprobar recorrido" }).click();
      const validation = page.locator("#points-errors"); await validation.waitFor();
      expect(await concurrentPoint.getByLabel("Latitud").getAttribute("aria-describedby")).toContain("points-errors");
      await concurrentPoint.getByLabel("Latitud").fill("41");
      await page.getByRole("button", { name: "Guardar recorrido" }).click();
      await expect.poll(async () => (await db.owner.query("SELECT rpt_latitude FROM public.route_points WHERE rpt_id=$1", [before[1].rpt_id])).rows[0].rpt_latitude).toBe("41.000000");
      expect(await page.locator("#edit-route-shortDescription").inputValue()).toBe("Borrador simultáneo");
      expect((await db.owner.query("SELECT rte_short_description FROM public.routes WHERE rte_id=$1", [id])).rows[0].rte_short_description).toBeNull();
      for (const width of [1440,390]) {
        await page.setViewportSize({ width, height: 900 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const control = page.getByRole("button", { name: "Añadir punto" }); await page.keyboard.press("Tab"); await control.focus();
        expect(await control.evaluate(element => element === document.activeElement && element.matches(":focus-visible"))).toBe(true);
        await page.keyboard.press("Tab"); expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");
        expect(await page.getByRole("button", { name: "Bajar punto 1" }).isVisible()).toBe(true);
        await concurrentPoint.getByLabel("Latitud").fill("91"); await page.getByRole("button", { name: "Comprobar recorrido" }).click();
        expect(await validation.isVisible()).toBe(true);
        expect(await concurrentPoint.getByLabel("Latitud").getAttribute("aria-describedby")).toContain("points-errors");
        await concurrentPoint.getByLabel("Latitud").fill("41");
      }
      await page.getByRole("link", { name: "Información", exact: true }).click(); await page.getByRole("alertdialog").waitFor();
      await page.getByRole("button", { name: "Seguir editando" }).click();
      await page.getByRole("button", { name: "Guardar cambios" }).click(); await page.getByText("Cambios guardados.").waitFor();
      await expect.poll(async () => (await db.owner.query("SELECT rte_short_description FROM public.routes WHERE rte_id=$1", [id])).rows[0].rte_short_description).toBe("Borrador simultáneo");
      await page.reload(); await page.getByRole("button", { name: `Ver ruta ${name}` }).click();
      await page.getByText("Borrador simultáneo").waitFor();
      expect((await db.owner.query("SELECT rpt_latitude FROM public.route_points WHERE rpt_id=$1", [before[1].rpt_id])).rows[0].rpt_latitude).toBe("41.000000");
      await page.getByRole("button", { name: "Editar recorrido" }).click();
      const first = page.getByRole("group", { name: new RegExp(`ID ${before[1].rpt_id}$`, "u") }); await first.getByLabel("Nombre").fill("Borrador");
      await page.getByRole("link", { name: "Información", exact: true }).click(); await page.getByRole("alertdialog").waitFor();
      await page.getByRole("button", { name: "Seguir editando" }).click(); expect(await first.getByLabel("Nombre").inputValue()).toBe("Borrador");
      await page.getByRole("link", { name: "Información", exact: true }).click(); await page.getByRole("button", { name: "Descartar y salir" }).click();
      await page.waitForURL(origin + `/gestion/establecimientos/${venues[0]}/informacion`);
      await db.owner.query("UPDATE public.routes SET rte_est_responsible_id=NULL WHERE rte_id=$1", [id]);
      await page.goto(origin + path); const item = page.getByRole("button", { name: `Ver ruta ${name}` }); await item.waitFor();
      await item.focus(); expect(await item.evaluate(element => element === document.activeElement)).toBe(true); await page.keyboard.press("Enter");
      await page.getByText("Responsabilidad: administración central").waitFor();
      expect(await page.getByRole("button", { name: "Editar recorrido" }).count()).toBe(0);
      await page.goto(origin + `/gestion/establecimientos/${venues[1]}/rutas`); await page.getByText(/Acceso denegado/u).waitFor();
      await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await page.getByRole("button", { name: "Cerrar sesión" }).click(); await page.getByText("Sesión cerrada.").waitFor();
      await enter(page, "unassigned", `/gestion/establecimientos/${venues[1]}/rutas`);
      expect(await page.getByRole("button", { name: `Ver ruta ${name}` }).count()).toBe(0);
      await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await page.getByRole("button", { name: "Cerrar sesión" }).click(); await page.getByText("Sesión cerrada.").waitFor();
      await enter(page, "admin", path); await page.getByRole("button", { name: `Ver ruta ${name}` }).click();
      expect(await page.getByRole("button", { name: "Editar recorrido" }).count()).toBe(0);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60000);
});
