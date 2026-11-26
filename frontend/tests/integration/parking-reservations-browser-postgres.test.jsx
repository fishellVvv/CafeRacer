// @vitest-environment node
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import process from "node:process";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { installTestEnvironment } from "../../../backend/tests/support/postgres-target.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I05.4 / IF-18 / real Chrome → Express → PostgreSQL → React parking confirmation", () => {
  let db, restore, pool, store, api, vite, browser, origin, venue;
  const users = new Map(), blocks = new Map(), sessions = new Set(), completed = [];
  const widths = [1440, 390], marker = "parking-confirmation-browser-" + randomUUID();
  const password = "contraseña ficticia confirmación 🔑", email = label => `${marker}-${label}@example.test`;
  const oldLogLevel = process.env.LOG_LEVEL, path = () => `/aparcamiento?establecimiento=${venue}`;
  const reservationPath = block => `/api/v1/parking-blocks/${block.id}/reservations`;
  const business = () => db.snapshot(["reservations", "credit_accounts", "credit_movements", "operation_records"]);

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app); process.env.LOG_LEVEL = "silent";
    ({ pool } = await import("../../../backend/src/db/pool.js"));
    expect((await pool.query("SELECT current_database() AS database,current_user AS role")).rows[0])
      .toEqual({ database: "caferacer_test", role: "caferacer_app" });
    const { hashPassword } = await import("../../../backend/src/security/passwords.js"), hash = await hashPassword(password);
    venue = (await db.owner.query(`INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude)
      VALUES ('CafeRacer I05.4','Dirección de prueba',true,40,-3) RETURNING est_id`)).rows[0].est_id;
    for (const [index, width] of widths.entries()) {
      for (const label of [`buyer-${width}`, `competitor-${width}`]) {
        const id = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
          VALUES ('Eva I05.4','Prueba','+34 000',$1,$2) RETURNING usr_id`, [email(label), hash])).rows[0].usr_id;
        users.set(label, id); await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id,cac_balance) VALUES ($1,100)", [id]);
      }
      const resources = {};
      for (const [offset, [name, capacity, cost]] of [["paid", 2, 30], ["full", 1, 10], ["expensive", 2, 200], ["uncertain", 2, 20]].entries()) {
        const date = `2030-06-${String(index * 4 + offset + 1).padStart(2, "0")}`;
        resources[name] = { date, id: (await db.owner.query(`INSERT INTO public.parking_blocks
          (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
          VALUES ($1,$2,$3,$4,$5,false) RETURNING pbl_id`, [venue, `${date}T08:00:00Z`, `${date}T09:00:00Z`, capacity, cost])).rows[0].pbl_id };
      }
      blocks.set(width, resources);
    }
    api = httpServer(); api.listen(0, "127.0.0.1"); await once(api, "listening");
    vite = await createServer({ root: repoPath("frontend"), configFile: repoPath("frontend/vite.config.js"), logLevel: "silent",
      server: { host: "127.0.0.1", port: 0, open: false, proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } } });
    await vite.listen(); origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    const { createApp } = await import("../../../backend/src/app.js"), { createSessionStore } = await import("../../../backend/src/security/sessions.js");
    const { sessionConfiguration } = await import("../../../backend/src/security/session-config.js");
    store = createSessionStore(pool);
    const app = createApp({ sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }),
      sessionPool: pool, sessionStore: store });
    api.on("request", (req, res) => {
      const requestPath = req.url;
      res.on("finish", () => {
        if (req.sessionID) sessions.add(req.sessionID);
        completed.push({ method: req.method, path: requestPath, status: res.statusCode });
      });
      app(req, res);
    });
    browser = await chromium.launch({ channel: "chrome", headless: true });
    await mkdir(repoPath("frontend/test-results"), { recursive: true });
    process.stdout.write(`Isolated integration: ${db.identity.database}, ${db.identity.role}, PostgreSQL ${db.identity.version}, Chrome ${browser.version()}\n`);
  }, 20000);

  afterAll(async () => {
    try {
      await browser?.close(); await vite?.close(); if (api) await new Promise(resolve => api.close(resolve));
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id IN (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]))", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_est_id=$1", [venue]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [venue]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email), actorIds: [...users.values()] });
        await db.verifyRestored();
      }
    } finally {
      restore?.(); if (oldLogLevel === undefined) delete process.env.LOG_LEVEL; else process.env.LOG_LEVEL = oldLogLevel;
      await db?.close();
    }
  });

  it.each(widths)("confirms, rejects without partial charges and recovers a persisted uncertain result at %i px", async width => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: "America/New_York" });
    const competitor = await browser.newContext(), page = await context.newPage(), resources = blocks.get(width);
    const buyerId = users.get(`buyer-${width}`), writes = [], errors = [], consoleErrors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") consoleErrors.push({ text: message.text(), url: message.location().url }); });
    page.on("request", request => { if (request.method() === "POST" && /\/parking-blocks\/\d+\/reservations$/u.test(request.url())) writes.push(request); });
    const balance = async () => (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [buyerId])).rows[0].cac_balance;
    async function capture(stage) {
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(async () => { await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: repoPath(`frontend/test-results/i054-${stage}-${width}.png`), fullPage: true });
    }
    async function choose(block) {
      await page.goto(origin + path());
      await page.getByLabel("Fecha", { exact: true }).fill(block.date);
      await page.getByRole("button", { name: `Seleccionar bloque ${block.id}`, exact: true }).click();
      await page.getByRole("heading", { name: "Resumen de la reserva", exact: true }).waitFor();
    }
    async function confirm(status) {
      const response = page.waitForResponse(item => item.request().method() === "POST" && /\/parking-blocks\/\d+\/reservations$/u.test(item.url()));
      // Two native clicks in the same turn exercise the immediate duplicate-send guard.
      const button = page.getByRole("button", { name: "Confirmar reserva", exact: true });
      await expect.poll(() => button.isEnabled()).toBe(true);
      await button.evaluate(element => { element.click(); element.click(); });
      const result = await response; expect(result.status()).toBe(status); return result;
    }
    try {
      await page.goto(origin + path()); await page.getByRole("heading", { name: "Iniciar sesión", exact: true }).waitFor();
      expect(new URL(page.url()).searchParams.get("returnTo")).toBe(path());
      await page.getByLabel("Correo electrónico", { exact: true }).fill(email(`buyer-${width}`));
      await page.getByLabel("Contraseña", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click(); await page.waitForURL(origin + path());

      await choose(resources.paid);
      await page.getByText("Saldo disponible:").waitFor();
      expect(await page.getByText(/10:00 - 11:00/u).count()).toBeGreaterThan(0);
      expect(writes).toHaveLength(0); await capture("review");
      const response = await confirm(201), reservation = await response.json();
      await page.getByRole("heading", { name: "Reserva confirmada", exact: true }).waitFor();
      await page.getByText("70 créditos", { exact: true }).waitFor();
      await capture("confirmed"); expect(writes).toHaveLength(1); expect(await balance()).toBe(70);
      expect(writes[0].postData()).toBeNull(); expect(writes[0].headers()["x-csrf-token"]).toMatch(/^[A-Za-z0-9_-]{43}$/u);
      expect((await db.owner.query("SELECT rsv_usr_id,rsv_pbl_id,rsv_status,rsv_credits_spent FROM public.reservations WHERE rsv_id=$1", [reservation.id])).rows)
        .toEqual([{ rsv_usr_id: buyerId, rsv_pbl_id: resources.paid.id, rsv_status: "confirmed", rsv_credits_spent: 30 }]);
      expect((await db.owner.query("SELECT cmv_amount,cmv_balance_after FROM public.credit_movements WHERE cmv_rsv_id=$1", [reservation.id])).rows)
        .toEqual([{ cmv_amount: 30, cmv_balance_after: 70 }]);
      expect(response.headers().location).toBe(`/api/v1/me/reservations/${reservation.id}`);
      const detail = await context.request.get(origin + response.headers().location); expect(detail.status()).toBe(200);
      expect(detail.headers()["cache-control"]).toBe("no-store"); expect(await detail.json()).toEqual(reservation);

      // The UI blocks a known duplicate; the backend independently rejects a direct request.
      await choose(resources.paid); const beforeDuplicate = await business();
      await page.getByText("Ya tienes una reserva confirmada para esta franja.").waitFor();
      expect(await page.getByRole("button", { name: "Confirmar reserva" }).isDisabled()).toBe(true);
      let buyerCsrf = (await (await context.request.get(origin + "/api/v1/auth/csrf")).json()).csrfToken;
      expect((await context.request.post(origin + reservationPath(resources.paid), { headers: { Origin: origin, "X-CSRF-Token": buyerCsrf } })).status()).toBe(409);
      expect(await business()).toEqual(beforeDuplicate); expect(writes).toHaveLength(1);

      await choose(resources.full);
      // Fill the last place through the real HTTP service after the buyer reviewed availability.
      let csrf = (await (await competitor.request.get(origin + "/api/v1/auth/csrf")).json()).csrfToken;
      expect((await competitor.request.post(origin + "/api/v1/auth/login", { headers: { Origin: origin, "X-CSRF-Token": csrf },
        data: { email: email(`competitor-${width}`), password } })).status()).toBe(200);
      csrf = (await (await competitor.request.get(origin + "/api/v1/auth/csrf")).json()).csrfToken;
      expect((await competitor.request.post(origin + reservationPath(resources.full), { headers: { Origin: origin, "X-CSRF-Token": csrf } })).status()).toBe(201);
      const beforeFull = await business(); await confirm(409);
      await page.getByText("Completo", { exact: true }).waitFor();
      expect(await page.getByRole("button", { name: `Seleccionar bloque ${resources.full.id}`, exact: true }).count()).toBe(0);
      expect(await business()).toEqual(beforeFull); expect(writes).toHaveLength(2);

      await choose(resources.expensive); const beforeInsufficient = await business();
      await page.getByText("70 créditos", { exact: true }).waitFor();
      expect(await page.getByRole("button", { name: "Confirmar reserva" }).isDisabled()).toBe(true);
      buyerCsrf = (await (await context.request.get(origin + "/api/v1/auth/csrf")).json()).csrfToken;
      expect((await context.request.post(origin + reservationPath(resources.expensive), { headers: { Origin: origin, "X-CSRF-Token": buyerCsrf } })).status()).toBe(409);
      await capture("insufficient"); expect(await business()).toEqual(beforeInsufficient); expect(await balance()).toBe(70); expect(writes).toHaveLength(2);

      await choose(resources.uncertain);
      let persisted;
      await page.route("**" + reservationPath(resources.uncertain), async route => {
        // Execute the real POST and COMMIT, then lose only the response body at the browser boundary.
        const upstream = await route.fetch(); expect(upstream.status()).toBe(201); persisted = await upstream.json();
        await route.fulfill({ status: 201, contentType: "application/json", body: "{" });
      }, { times: 1 });
      await confirm(201);
      await page.getByText(/El resultado es incierto/u).waitFor(); await capture("uncertain");
      expect(persisted.resourceId).toBe(resources.uncertain.id); expect(await balance()).toBe(50); expect(writes).toHaveLength(3);
      const beforeInspection = await business();
      await page.getByRole("button", { name: "Comprobar mis reservas", exact: true }).click();
      await page.getByText(`Reserva ${persisted.id}: Confirmada. Consumo histórico: 20 créditos.`, { exact: true }).waitFor();
      await page.getByRole("button", { name: `Mostrar reserva localizada ${persisted.id}`, exact: true }).click();
      await page.getByRole("heading", { name: "Reserva confirmada", exact: true }).waitFor();
      await page.getByText("50 créditos", { exact: true }).waitFor(); await capture("recovered");
      expect(writes).toHaveLength(3); expect(await business()).toEqual(beforeInspection);
      const own = await context.request.get(origin + "/api/v1/me/reservations?page=1&pageSize=20");
      expect(own.status()).toBe(200); expect((await own.json()).items.map(row => row.id)).toEqual([persisted.id, reservation.id]);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.credit_movements WHERE cmv_rsv_id=$1", [persisted.id])).rows[0].n).toBe(1);
      const serverWrites = completed.filter(item => item.method === "POST" && [resources.paid, resources.expensive, resources.uncertain].some(block => item.path === reservationPath(block)));
      expect(serverWrites.map(item => item.status)).toEqual([201, 409, 409, 201]);
      expect(errors).toEqual([]);
      // Chrome logs expected HTTP conflicts as resource errors. No other console error is accepted.
      expect(consoleErrors.filter(message => !/^Failed to load resource: the server responded with a status of 409 \(Conflict\)$/u.test(message.text))).toEqual([]);
    } finally { await context.close(); await competitor.close(); }
  }, 60000);
});
