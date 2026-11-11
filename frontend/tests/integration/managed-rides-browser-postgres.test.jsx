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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-21 / Preview, Chrome, Express and PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin, typeId;
  const users = new Map(), venues = [], sessions = new Set(), types = [], blocks = [], marker = `if21-${randomUUID()}`;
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
        const eventIds = (await db.owner.query("SELECT evt_id FROM public.events WHERE evt_title LIKE $1", [marker + "%"])).rows.map(row => row.evt_id);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [eventIds]);
        const rides = (await db.owner.query("SELECT ord_id FROM public.organized_rides WHERE ord_title LIKE $1", [marker + "%"])).rows.map(row => row.ord_id);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_ord_id=ANY($1::bigint[])", [rides]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_ord_id=ANY($1::bigint[])", [rides]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [rides]);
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
  it("verifica IF-21 y Agenda con gestor y administrador reales", async () => {
    const routeId = (await db.owner.query(`INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
      VALUES ($1,'easy','linear','unpublished',$2,$2) RETURNING rte_id`, [marker + " ruta", venues[0]])).rows[0].rte_id;
    await db.owner.query(`INSERT INTO public.route_points(rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude)
      VALUES ($1,10,'departure',40,-3),($1,30,'arrival',41,-4)`, [routeId]);
    const context = await browser.newContext(), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    const name = marker + " salida", management = `/gestion/establecimientos/${venues[0]}/salidas`;
    async function choose() { await page.goto(origin + management); await page.getByRole("button", { name: `Ver salida ${name}` }).click(); }
    async function action(label, confirmation) { await page.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: confirmation, exact: true }).click(); }
    try {
      await enter(page, "manager", management); await page.getByRole("button", { name: "Crear salida" }).click();
      await page.getByLabel("Título", { exact: true }).fill(name); await page.getByLabel("Punto de encuentro").fill("Plaza");
      await page.getByLabel("Inicio (Europe/Madrid)").fill("2099-06-02T12:00"); await page.getByLabel("Fin previsto (Europe/Madrid)").fill("2099-06-02T14:00");
      await page.getByLabel("Apertura de inscripción (Europe/Madrid)").fill("2099-06-01T10:00"); await page.getByLabel("Cierre de inscripción (Europe/Madrid)").fill("2099-06-02T11:00");
      await page.getByLabel("Capacidad", { exact: true }).fill("5"); await page.getByLabel("Coste en créditos").fill("0");
      await page.getByRole("option", { name: new RegExp(marker + " ruta") }).waitFor({ state: "attached" });
      await page.getByLabel("Ruta asociada").selectOption(routeId); await page.getByText("Recorrido completo.").waitFor();
      await page.getByRole("button", { name: "Guardar salida" }).click(); await page.getByText("Salida guardada correctamente.").waitFor();
      const row = (await db.owner.query("SELECT ord_id FROM public.organized_rides WHERE ord_title=$1", [name])).rows[0]; expect(row).toBeDefined(); const id = row.ord_id;
      await page.getByRole("button", { name: "Editar salida" }).click(); await page.getByLabel("Descripción", { exact: true }).fill("Descripción modificada");
      await page.getByRole("button", { name: "Guardar salida" }).click();
      await expect.poll(async () => (await db.owner.query("SELECT ord_description FROM public.organized_rides WHERE ord_id=$1", [id])).rows[0].ord_description).toBe("Descripción modificada");
      await action("Publicar salida", "Confirmar publicación"); await page.getByText("Salida publicada.").waitFor();
      await page.goto(origin + "/agenda"); await page.getByRole("link", { name: `Ver salida: ${name}` }).waitFor();
      await choose(); await action("Retirar salida", "Confirmar retirada"); await page.getByText("Salida retirada.").waitFor();
      await Promise.all([page.waitForResponse(response => response.url().includes("/api/v1/activities?") && response.status() === 200), page.goto(origin + "/agenda")]);
      await expect.poll(() => page.getByRole("link", { name: `Ver salida: ${name}` }).count()).toBe(0);
      await choose(); await action("Publicar salida", "Confirmar publicación"); await page.getByText("Salida publicada.").waitFor();
      await action("Cancelar salida", "Confirmar cancelación"); await page.getByText("Salida cancelada.").waitFor();
      expect((await db.owner.query("SELECT ord_publication_status,ord_cancelled,ord_rte_id FROM public.organized_rides WHERE ord_id=$1", [id])).rows[0]).toEqual({ ord_publication_status: "published", ord_cancelled: true, ord_rte_id: routeId });
      await page.goto(origin + `/agenda/salidas/${id}`); await page.getByText("Actividad cancelada").waitFor();
      const adminContext = await browser.newContext(), adminPage = await adminContext.newPage();
      try { await enter(adminPage, "admin", management); await adminPage.getByRole("button", { name: `Ver salida ${name}` }).click();
        await adminPage.getByText(/Publicada · Cancelada/u).waitFor(); } finally { await adminContext.close(); }
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60000);
});
