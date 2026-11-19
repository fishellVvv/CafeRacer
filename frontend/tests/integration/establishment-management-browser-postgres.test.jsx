// @vitest-environment node
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { installTestEnvironment } from "../../../backend/tests/support/postgres-target.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I03.5 / IF-19 and IF-26 / Chrome, Express and PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin, typeId;
  const users = new Map(), venues = [], sessions = new Set(), types = [], blocks = [], marker = `i035-${randomUUID()}`;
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
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager' WHERE usr_id=$1", [users.get("unassigned")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    api = httpServer(); api.listen(0, "127.0.0.1"); await once(api, "listening");
    vite = await createServer({ root: repoPath("frontend"), configFile: repoPath("frontend/vite.config.js"), logLevel: "silent",
      server: { host: "127.0.0.1", port: 0, open: false, proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } } });
    await vite.listen(); origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    const { createApp } = await import("../../../backend/src/app.js"), { createSessionStore } = await import("../../../backend/src/security/sessions.js");
    const { sessionConfiguration } = await import("../../../backend/src/security/session-config.js");
    store = createSessionStore(pool);
    const app = createApp({ sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }), sessionPool: pool, sessionStore: store });
    api.on("request", (req, res) => { res.on("finish", () => { if (req.sessionID) sessions.add(req.sessionID); }); app(req, res); });
    browser = await chromium.launch({ channel: "chrome", headless: true });
  }, 30000);

  afterAll(async () => {
    try {
      await browser?.close(); await vite?.close(); if (api) await new Promise(resolve => api.close(resolve));
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        const created = (await db.owner.query("SELECT est_id FROM public.establishments WHERE est_trade_name LIKE $1", [marker + "%"])).rows.map(row => row.est_id);
        const ids = [...new Set([...venues, ...created])];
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
  async function responsive(page) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => document.fonts.ready);
      for (const size of ["100%", "200%", "100%"]) {
        await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      }
    }
  }

  it("verifies manager authorization, persistence, service availability and access restrictions", async () => {
    const context = await browser.newContext(), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    try {
      await enter(page, "manager", `/gestion/establecimientos/${venues[0]}/informacion`);
      await page.getByLabel("Horarios").waitFor(); expect(await page.getByLabel("Horarios").inputValue()).toBe("Horario inicial");
      await responsive(page);
      await page.getByLabel("Horarios").fill("Horario integrado"); await page.getByLabel("Teléfono").fill("+34 911 222 333");
      await page.getByLabel("Avisos operativos").fill("Aviso integrado");
      await page.getByRole("button", { name: "Guardar información" }).click(); await page.getByText("Cambios guardados.").waitFor();
      await page.getByRole("button", { name: /^Marcar no disponible/u }).click();
      await page.getByRole("button", { name: /^Marcar disponible/u }).waitFor();
      const row = (await db.owner.query(`SELECT est_opening_hours,est_contact_phone,est_operational_notices FROM public.establishments WHERE est_id=$1`, [venues[0]])).rows[0];
      expect(row).toEqual({ est_opening_hours: "Horario integrado", est_contact_phone: "+34 911 222 333", est_operational_notices: "Aviso integrado" });
      const persisted = (await db.owner.query("SELECT esv_name,esv_description,esv_available,esv_stp_id FROM public.establishment_services WHERE esv_est_id=$1", [venues[0]])).rows[0];
      expect(persisted).toEqual({ esv_name: "Foso", esv_description: "Descripción persistida", esv_available: false, esv_stp_id: typeId });
      const csrf = (await (await context.request.get(origin + "/api/v1/auth/csrf")).json()).csrfToken;
      expect((await context.request.get(origin + `/api/v1/establishments/${venues[1]}/operational-info`)).status()).toBe(403);
      expect((await context.request.get(origin + "/api/v1/admin/establishments")).status()).toBe(403);
      expect((await context.request.patch(origin + `/api/v1/establishments/${venues[0]}/operational-info`, { headers: { Origin: origin, "X-CSRF-Token": csrf }, data: { tradeName: "No" } })).status()).toBe(422);
      expect((await context.request.patch(origin + `/api/v1/establishments/${venues[0]}/operational-info`, { headers: { Origin: origin }, data: { openingHours: "No" } })).status()).toBe(403);
      expect((await context.request.patch(origin + `/api/v1/establishments/${venues[0]}/operational-info`, { headers: { Origin: "http://invalid.example", "X-CSRF-Token": csrf }, data: { openingHours: "No" } })).status()).toBe(403);
      await page.goto(origin + `/gestion/establecimientos/${venues[1]}/informacion`); await page.getByText(/Acceso denegado/u).waitFor();
      expect(await page.getByLabel("Horarios").count()).toBe(0);
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
      expect((await context.request.get(origin + `/api/v1/establishments/${venues[0]}/operational-info`)).status()).toBe(401);
      await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]);
      await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await page.getByRole("button", { name: "Cerrar sesión" }).click();
      await enter(page, "ordinary", "/cuenta");
      await page.goto(origin + `/gestion/establecimientos/${venues[0]}/informacion`);
      await page.getByText(/Acceso denegado/u).waitFor();
      expect(await page.getByLabel("Horarios").count()).toBe(0);
      expect(errors).toEqual([]);
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]); await context.close(); }
  }, 60000);

  it("verifies administrative creation, edits, state transitions, conflict and uncertain recovery", async () => {
    const context = await browser.newContext(), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", msg => { if (msg.type() === "error" && !msg.text().includes("409")) errors.push(msg.text()); });
    const activeName = marker + " Creado", inactiveName = marker + " Sin coordenadas";
    try {
      await enter(page, "admin", "/admin/establecimientos");
      await page.getByRole("button", { name: `Ver establecimiento ${marker} ${names[0]}` }).waitFor();
      await responsive(page); await page.keyboard.press("Tab"); expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
      async function create(name, active, withService) {
        await page.getByRole("button", { name: "Crear establecimiento", exact: true }).first().click();
        await page.getByLabel("Nombre comercial *").fill(name); await page.getByLabel("Dirección *").fill("Dirección creada");
        await page.getByLabel("Estado *").selectOption(active ? "true" : "false");
        if (active) { await page.getByLabel("Latitud").fill("40.25"); await page.getByLabel("Longitud").fill("-3.5"); }
        if (withService) {
          await page.getByRole("button", { name: "Añadir servicio" }).click(); await page.getByLabel("Tipo de servicio 1 *").selectOption(typeId);
          await page.getByLabel("Disponibilidad del servicio 1 *").selectOption("true"); await page.getByLabel("Nombre del servicio 1").fill("Inicial");
          await responsive(page);
        }
        const response = page.waitForResponse(res => res.request().method() === "POST" && res.url().endsWith("/admin/establishments"));
        await page.getByRole("button", { name: "Crear establecimiento", exact: true }).click();
        const result = await response; expect(result.status()).toBe(201); const body = await result.json();
        await page.getByText("Establecimiento creado correctamente.").waitFor(); return body;
      }
      const created = await create(activeName, true, true);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_est_id=$1", [created.id])).rows).toEqual([{ cac_balance: 0 }]);
      expect((await db.owner.query("SELECT esv_name FROM public.establishment_services WHERE esv_est_id=$1", [created.id])).rows).toEqual([{ esv_name: "Inicial" }]);
      await page.getByRole("button", { name: "Editar datos estructurales" }).click();
      await page.getByLabel("Latitud").fill(""); await page.getByRole("button", { name: "Guardar cambios" }).click();
      await page.getByText(/ambas coordenadas válidas/u).waitFor();
      await page.getByLabel("Latitud").fill("41.5"); await page.getByRole("button", { name: "Guardar cambios" }).click();
      await page.getByText("Datos estructurales actualizados.").waitFor();
      expect((await db.owner.query("SELECT est_latitude FROM public.establishments WHERE est_id=$1", [created.id])).rows[0].est_latitude).toBe("41.500000");
      await page.getByRole("button", { name: "Añadir servicio", exact: true }).click();
      await page.getByLabel("Tipo de servicio", { exact: true }).selectOption(typeId); await page.getByLabel("Disponibilidad del servicio", { exact: true }).selectOption("false");
      await page.getByLabel("Nombre del servicio", { exact: true }).fill("Adicional"); await page.getByRole("button", { name: "Guardar cambios" }).click();
      await page.getByText("Servicio guardado.").waitFor();
      await page.getByRole("button", { name: /Editar servicio Adicional/u }).click();
      await page.getByLabel("Tipo de servicio", { exact: true }).selectOption(types[1]);
      await page.getByLabel("Disponibilidad del servicio", { exact: true }).selectOption("true"); await page.getByRole("button", { name: "Guardar cambios" }).click();
      await page.getByText("Servicio guardado.").waitFor();
      expect((await db.owner.query("SELECT esv_stp_id,esv_available FROM public.establishment_services WHERE esv_est_id=$1 AND esv_name='Adicional'", [created.id])).rows)
        .toEqual([{ esv_stp_id: types[1], esv_available: true }]);
      await page.getByRole("link", { name: "Editar información operativa" }).click(); await page.getByLabel("Horarios").fill("Horario admin");
      await page.getByRole("button", { name: "Guardar información" }).click(); await page.getByText("Cambios guardados.").waitFor();
      expect((await db.owner.query("SELECT est_opening_hours FROM public.establishments WHERE est_id=$1", [created.id])).rows[0].est_opening_hours).toBe("Horario admin");
      await page.goto(origin + "/admin/establecimientos"); await page.getByRole("button", { name: `Ver establecimiento ${activeName}` }).click();
      await page.getByRole("button", { name: "Desactivar establecimiento" }).click();
      expect(await page.getByRole("button", { name: "Confirmar desactivación" }).evaluate(element => element === document.activeElement)).toBe(true);
      await responsive(page);
      await page.getByRole("button", { name: "Cancelar", exact: true }).click();
      expect((await db.owner.query("SELECT est_active FROM public.establishments WHERE est_id=$1", [created.id])).rows[0].est_active).toBe(true);
      await page.getByRole("button", { name: "Desactivar establecimiento" }).click(); await page.getByRole("button", { name: "Confirmar desactivación" }).click();
      await page.getByText("Establecimiento desactivado.").waitFor();
      expect((await context.request.get(origin + `/api/v1/establishments/${created.id}`)).status()).toBe(404);
      await page.getByRole("button", { name: "Reactivar establecimiento" }).click(); await page.getByRole("button", { name: "Confirmar reactivación" }).click();
      await page.getByText("Establecimiento reactivado.").waitFor();
      expect((await context.request.get(origin + `/api/v1/establishments/${created.id}`)).status()).toBe(200);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_est_id=$1", [created.id])).rows).toEqual([{ cac_balance: 0 }]);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.establishment_services WHERE esv_est_id=$1", [created.id])).rows[0].n).toBe(2);
      const inactive = await create(inactiveName, false, false);
      await page.getByText(new RegExp(`Inactivo · ${inactive.id}`, "u")).waitFor();
      await page.getByRole("button", { name: "Reactivar establecimiento" }).click(); await page.getByText(/completa ambas coordenadas/u).waitFor();
      expect(await page.getByRole("button", { name: "Confirmar reactivación" }).isDisabled()).toBe(true);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.establishment_services WHERE esv_est_id=$1", [inactive.id])).rows[0].n).toBe(0);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_est_id=$1", [created.id])).rows[0].n).toBe(7);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 90000);

  it("checks confirmed-reservation conflicts, uncertain responses and an unassigned manager", async () => {
    const block = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',3,0,false) RETURNING pbl_id`, [venues[0]])).rows[0].pbl_id;
    blocks.push(block);
    await db.owner.query(`INSERT INTO public.reservations(rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,$2,$3,clock_timestamp()-interval '1 day','confirmed',0)`, [users.get("ordinary"), block, venues[0]]);
    const context = await browser.newContext(), page = await context.newPage(), unassignedContext = await browser.newContext(), unassigned = await unassignedContext.newPage();
    const errors = [];
    for (const tab of [page, unassigned]) {
      tab.on("pageerror", error => errors.push(error.message));
      tab.on("console", msg => { if (msg.type() === "error" && !/409|ERR_FAILED/u.test(msg.text())) errors.push(msg.text()); });
    }
    try {
      await enter(page, "admin", "/admin/establecimientos");
      await page.getByRole("button", { name: `Ver establecimiento ${marker} ${names[0]}` }).click();
      await page.getByRole("button", { name: "Desactivar establecimiento" }).click(); await page.getByRole("button", { name: "Confirmar desactivación" }).click();
      await page.getByText(/reservas confirmadas pendientes de finalizar/u).waitFor();
      expect((await db.owner.query("SELECT est_active FROM public.establishments WHERE est_id=$1", [venues[0]])).rows[0].est_active).toBe(true);
      await page.getByRole("button", { name: "Consultar estado actual" }).click();
      await page.getByRole("button", { name: `Ver establecimiento ${marker} ${names[1]}` }).click();
      let attempts = 0;
      await page.route(`**/api/v1/admin/establishments/${venues[1]}/deactivate`, async route => {
        attempts++; const response = await route.fetch(); expect(response.status()).toBe(200); await route.abort("failed");
      });
      await page.getByRole("button", { name: "Desactivar establecimiento" }).click(); await page.getByRole("button", { name: "Confirmar desactivación" }).click();
      await page.getByText(/No se ha podido confirmar el resultado/u).waitFor();
      expect((await db.owner.query("SELECT est_active FROM public.establishments WHERE est_id=$1", [venues[1]])).rows[0].est_active).toBe(false);
      await page.getByRole("button", { name: "Consultar estado actual" }).click(); await page.getByRole("button", { name: "Reactivar establecimiento" }).waitFor();
      expect(attempts).toBe(1);
      await enter(unassigned, "unassigned", "/cuenta");
      await unassigned.goto(origin + `/gestion/establecimientos/${venues[0]}/informacion`);
      await unassigned.getByText(/Acceso denegado/u).waitFor(); expect(await unassigned.getByLabel("Horarios").count()).toBe(0);
      expect((await unassignedContext.request.get(origin + `/api/v1/establishments/${venues[0]}/operational-info`)).status()).toBe(403);
      expect((await context.request.get(origin + "/api/v1/admin/establishments/9223372036854775806")).status()).toBe(404);
      expect(errors).toEqual([]);
    } finally { await context.close(); await unassignedContext.close(); }
  }, 60000);
});
