// @vitest-environment node
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { installTestEnvironment } from "../../../backend/tests/support/postgres-target.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I05.1 / IF-18, IF-23 / React, Chrome, HTTP and isolated PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin;
  const users = [], venues = [], sessions = new Set(), marker = "parking-browser-" + randomUUID();
  const password = "contraseña ficticia aparcamiento 🔑", email = label => `${marker}-${label}@example.test`;
  const labels = ["manager", "admin", "ordinary"], oldLogLevel = process.env.LOG_LEVEL;
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app); process.env.LOG_LEVEL = "silent";
    ({ pool } = await import("../../../backend/src/db/pool.js"));
    const { hashPassword } = await import("../../../backend/src/security/passwords.js"), hash = await hashPassword(password);
    for (const active of [true, false]) {
      const id = (await db.owner.query(`INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude)
        VALUES ($1,'Dirección de prueba',$2,40,-3) RETURNING est_id`, [active ? "CafeRacer Centro I05.1" : "CafeRacer Norte I05.1", active])).rows[0].est_id;
      venues.push(id); await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id) VALUES ($1)", [id]);
    }
    for (const label of labels) {
      const id = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ($1,'Prueba','+34 000',$2,$3) RETURNING usr_id`, [label, email(label), hash])).rows[0].usr_id;
      users.push(id); await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id) VALUES ($1)", [id]);
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [venues[0], users[0]]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users[1]]);
    api = httpServer(); api.listen(0, "127.0.0.1"); await once(api, "listening");
    vite = await createServer({ root: repoPath("frontend"), configFile: repoPath("frontend/vite.config.js"), logLevel: "silent",
      server: { host: "127.0.0.1", port: 0, open: false, proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } } });
    await vite.listen(); origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    const { createApp } = await import("../../../backend/src/app.js"), { createSessionStore } = await import("../../../backend/src/security/sessions.js");
    const { sessionConfiguration } = await import("../../../backend/src/security/session-config.js");
    store = createSessionStore(pool);
    const app = createApp({ sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }),
      sessionPool: pool, sessionStore: store });
    api.on("request", (req, res) => { res.on("finish", () => { if (req.sessionID) sessions.add(req.sessionID); }); app(req, res); });
    browser = await chromium.launch({ channel: "chrome", headless: true });
  });
  afterAll(async () => {
    try {
      await browser?.close(); await vite?.close(); if (api) await new Promise(resolve => api.close(resolve));
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        const blocks = (await db.owner.query("SELECT pbl_id FROM public.parking_blocks WHERE pbl_est_id=ANY($1::bigint[])", [venues])).rows.map(row => row.pbl_id);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_rsv_id IN (SELECT rsv_id FROM public.reservations WHERE rsv_pbl_id=ANY($1::bigint[]))", [blocks]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=ANY($2::bigint[])", [users, venues]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [venues]);
        await db.clearRequestLimits({ emails: labels.map(email), actorIds: users }); await db.verifyRestored();
      }
    } finally {
      restore?.(); if (oldLogLevel === undefined) delete process.env.LOG_LEVEL; else process.env.LOG_LEVEL = oldLogLevel;
      await db?.close();
    }
  });

  it("creates, edits, consults and reassigns blocks through the real endpoints at desktop/mobile sizes", async () => {
    const management = `/gestion/establecimientos/${venues[0]}/aparcamiento`;
    const contexts = await Promise.all(labels.map(() => browser.newContext({ timezoneId: "America/New_York" })));
    const [manager, admin, ordinary] = await Promise.all(contexts.map(context => context.newPage()));
    const errors = [], writes = [];
    for (const page of [manager, admin, ordinary]) {
      page.on("pageerror", error => errors.push(error.name));
      page.on("request", req => { if (["POST", "PATCH"].includes(req.method()) && req.url().includes("/parking-blocks")) writes.push(req); });
    }
    async function enter(page, label, path) {
      await page.goto(origin + path); await page.getByRole("heading", { name: "Iniciar sesión", exact: true }).waitFor();
      expect(new URL(page.url()).searchParams.get("returnTo")).toBe(path);
      await page.getByLabel("Correo electrónico", { exact: true }).fill(email(label));
      await page.getByLabel("Contraseña", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.waitForURL(origin + path);
    }
    async function capture(page, name) {
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => document.fonts.ready);
        await page.evaluate(async () => {
          document.activeElement?.blur(); window.scrollTo(0, 0);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.screenshot({ path: repoPath(`frontend/test-results/i051-${name}-${width}.png`), fullPage: true });
      }
    }
    try {
      await enter(manager, "manager", management);
      await manager.getByRole("button", { name: "Crear nuevo", exact: true }).click();
      const createDialog = manager.getByRole("dialog", { name: "Crear bloque de aparcamiento", exact: true });
      await createDialog.getByLabel("Inicio", { exact: true }).fill("2030-06-01T10:00");
      await createDialog.getByLabel("Fin", { exact: true }).fill("2030-06-01T11:00");
      await manager.getByLabel("Capacidad", { exact: true }).fill("4");
      await capture(manager, "create");
      const creation = manager.waitForResponse(response => response.request().method() === "POST" && response.url().endsWith("/parking-blocks"));
      await manager.getByRole("button", { name: "Guardar", exact: true }).click();
      const createdResponse = await creation; expect(createdResponse.status()).toBe(201); const block = await createdResponse.json();
      expect(block).toMatchObject({ establishmentId: venues[0], startsAt: "2030-06-01T08:00:00.000Z", endsAt: "2030-06-01T09:00:00.000Z", capacity: 4, creditCost: 0 });
      await manager.getByRole("button", { name: `Consultar bloque ${block.id}`, exact: true }).click();
      expect(await manager.getByRole("dialog", { name: `Bloque de aparcamiento ${block.id.padStart(3, "0")}` })
        .getByLabel("Inicio", { exact: true }).inputValue()).toBe("2030-06-01T10:00");
      expect(await manager.getByLabel("Establecimiento de destino").count()).toBe(0);
      await manager.getByLabel("Capacidad", { exact: true }).fill("6"); await manager.getByLabel("Coste en créditos").fill("2");
      const editing = manager.waitForResponse(response => response.request().method() === "PATCH" && response.url().includes("/parking-blocks/"));
      await manager.getByRole("button", { name: "Guardar", exact: true }).click(); expect((await editing).status()).toBe(200);
      await manager.getByRole("dialog", { name: `Bloque de aparcamiento ${block.id.padStart(3, "0")}` }).waitFor({ state: "hidden" });

      await enter(ordinary, "ordinary", `/aparcamiento?establecimiento=${venues[0]}`);
      await ordinary.getByLabel("Fecha", { exact: true }).fill("2030-06-01");
      const slots = ordinary.getByRole("list", { name: "Bloques de aparcamiento disponibles" }); await slots.waitFor();
      expect(await slots.getByText("Coste: 2 créditos", { exact: true }).count()).toBe(1);
      expect(await slots.getByText("6/6 plazas disponibles", { exact: true }).count()).toBe(1);
      expect(await ordinary.getByRole("button", { name: /reservar|cancelar/iu }).count()).toBe(0);
      await capture(ordinary, "availability");

      await enter(admin, "admin", management);
      await admin.getByRole("button", { name: `Consultar bloque ${block.id}`, exact: true }).click();
      await admin.getByLabel("Establecimiento de destino").selectOption(venues[1]);
      await capture(admin, "reassign");
      const reassignment = admin.waitForResponse(response => response.request().method() === "PATCH" && response.url().includes("/parking-blocks/"));
      await admin.getByRole("button", { name: "Guardar", exact: true }).click(); expect((await reassignment).status()).toBe(200);
      await admin.waitForURL(origin + `/gestion/establecimientos/${venues[1]}/aparcamiento`);
      await admin.getByRole("button", { name: `Consultar bloque ${block.id}`, exact: true }).waitFor();
      await ordinary.getByRole("button", { name: "Actualizar disponibilidad", exact: true }).click();
      await ordinary.getByText("No hay bloques de aparcamiento para esta fecha.", { exact: true }).waitFor();
      expect((await db.owner.query("SELECT pbl_est_id,pbl_capacity,pbl_credit_cost FROM public.parking_blocks WHERE pbl_id=$1", [block.id])).rows)
        .toEqual([{ pbl_est_id: venues[1], pbl_capacity: 6, pbl_credit_cost: 2 }]);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_pbl_id=$1", [block.id])).rows[0].n).toBe(3);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.reservations")).rows[0].n).toBe(0);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.credit_movements")).rows[0].n).toBe(0);
      expect(writes.map(req => req.method())).toEqual(["POST", "PATCH", "PATCH"]);
      expect(writes.every(req => /^[A-Za-z0-9_-]{43}$/u.test(req.headers()["x-csrf-token"]))).toBe(true);
      expect(writes[1].postDataJSON()).toEqual({ capacity: 6, creditCost: 2 });
      expect(writes[2].postDataJSON()).toEqual({ establishmentId: venues[1] });
      expect(errors).toEqual([]);
    } finally { await Promise.all(contexts.map(context => context.close())); }
  }, 60000);
  it("cancels a reserved block and refunds its historical consumption through IF-23", async () => {
    const block = (await db.owner.query(`INSERT INTO public.parking_blocks
      (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2099-07-01T10:00Z','2099-07-01T11:00Z',3,8,false) RETURNING pbl_id`, [venues[0]])).rows[0].pbl_id;
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=30 WHERE cac_usr_id=$1", [users[2]]);
    const { consumeReservationCredits } = await import("../../../backend/src/modules/credits/credits.service.js");
    await db.application.query("BEGIN");
    let reservation;
    try {
      reservation = (await db.application.query(`INSERT INTO public.reservations
        (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,clock_timestamp(),'confirmed',8) RETURNING rsv_id`, [users[2],block,venues[0]])).rows[0].rsv_id;
      await consumeReservationCredits(db.application,reservation); await db.application.query("COMMIT");
    } catch (error) { await db.application.query("ROLLBACK"); throw error; }
    const context = await browser.newContext(), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.goto(origin + `/gestion/establecimientos/${venues[0]}/aparcamiento`);
      await page.getByLabel("Correo electrónico", { exact: true }).fill(email("manager"));
      await page.getByLabel("Contraseña", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("button", { name: `Consultar bloque ${block}` }).click();
      await page.getByRole("button", { name: "Cancelar", exact: true }).click();
      await page.getByRole("dialog", { name: "Confirmar cancelación del bloque" }).getByText(/irreversible/u).waitFor();
      const response = page.waitForResponse(value => value.url().endsWith(`/parking-blocks/${block}/cancel`) && value.request().method() === "POST");
      await page.getByRole("button", { name: "Confirmar cancelación" }).click();
      expect((await response).status()).toBe(200);
      await page.getByRole("dialog", { name: `Bloque de aparcamiento ${block.padStart(3, "0")}` }).getByText("Cancelado", { exact: true }).waitFor();
      expect(await page.getByLabel("Capacidad", { exact: true }).isDisabled()).toBe(true);
      expect(await page.getByRole("button", { name: "Guardar", exact: true }).count()).toBe(0);
      expect(await page.getByRole("button", { name: "Cancelar", exact: true }).count()).toBe(0);
      expect((await db.owner.query("SELECT rsv_status,rsv_cancellation_origin FROM public.reservations WHERE rsv_id=$1",[reservation])).rows[0]).toEqual({ rsv_status: "cancelled", rsv_cancellation_origin: "resource_cancellation" });
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1",[users[2]])).rows[0].cac_balance).toBe(30);
      expect((await db.owner.query("SELECT cmv_operation_type,cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id",[reservation])).rows).toEqual([
        { cmv_operation_type: "reservation_consumption", cmv_amount: 8 }, { cmv_operation_type: "reservation_refund", cmv_amount: 8 }]);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60000);

});
