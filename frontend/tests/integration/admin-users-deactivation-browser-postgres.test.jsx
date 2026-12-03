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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-27 deactivation with Chrome and PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin, venue, block, reservation;
  const users = new Map(), sessions = new Set(), marker = `if27-deactivate-${randomUUID()}`;
  const password = "contraseña ficticia gestión 🔑", email = name => `${marker}-${name}@example.test`, oldLogLevel = process.env.LOG_LEVEL;
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app); process.env.LOG_LEVEL = "silent";
    ({ pool } = await import("../../../backend/src/db/pool.js"));
    const { hashPassword } = await import("../../../backend/src/security/passwords.js"), hash = await hashPassword(password);
    venue = (await db.owner.query(`INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude)
      VALUES ($1,'Fixture',true,40,-3) RETURNING est_id`, [marker])).rows[0].est_id;
    for (const name of ["admin", "target"]) {
      const id = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ($1,'Prueba','+34 000',$2,$3) RETURNING usr_id`, [name, email(name), hash])).rows[0].usr_id;
      users.set(name, id); await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id,cac_balance) VALUES ($1,40)", [id]);
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    block = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2099-06-01T10:00Z','2099-06-01T11:00Z',2,8,false) RETURNING pbl_id`, [venue])).rows[0].pbl_id;
    const { consumeReservationCredits } = await import("../../../backend/src/modules/credits/credits.service.js");
    await db.application.query("BEGIN");
    try {
      reservation = (await db.application.query(`INSERT INTO public.reservations(rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,clock_timestamp(),'confirmed',8) RETURNING rsv_id`, [users.get("target"),block,venue])).rows[0].rsv_id;
      await consumeReservationCredits(db.application, reservation); await db.application.query("COMMIT");
    } catch (error) { await db.application.query("ROLLBACK"); throw error; }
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
        const ids = [...users.values()];
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_usr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id IN (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]))", [ids]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=$1", [block]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions],ids]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [venue]);
        await db.clearRequestLimits({ emails: ["admin", "target"].map(email), actorIds: ids }); await db.verifyRestored();
      }
    } finally { restore?.(); if (oldLogLevel === undefined) delete process.env.LOG_LEVEL; else process.env.LOG_LEVEL = oldLogLevel; await db?.close(); }
  }, 30000);
  it("invalidates the target session and refunds a confirmed paid reservation", async () => {
    const contexts = await Promise.all([browser.newContext(),browser.newContext()]), [admin,target] = await Promise.all(contexts.map(context => context.newPage()));
    const errors = []; for (const page of [admin,target]) page.on("pageerror", error => errors.push(error.message));
    async function enter(page, name, path) {
      await page.goto(origin + path); await page.getByLabel("Correo electrónico", { exact: true }).fill(email(name));
      await page.getByLabel("Contraseña", { exact: true }).fill(password); await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.waitForURL(origin + path);
    }
    try {
      await enter(target,"target","/cuenta"); await enter(admin,"admin","/admin/usuarios");
      expect((await db.owner.query("SELECT count(*)::int n FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("target")])).rows[0].n).toBeGreaterThan(0);
      await admin.getByRole("combobox", { name: "Estado" }).selectOption("active");
      await admin.getByRole("searchbox", { name: "Buscar", exact: true }).fill(email("target"));
      await admin.getByRole("button", { name: "Ver cuenta de target Prueba" }).click();
      const detail = admin.getByRole("dialog", { name: "target Prueba" });
      await detail.getByRole("button", { name: "Desactivar cuenta" }).click();
      const confirmation = admin.getByRole("dialog", { name: "Confirmar desactivación de cuenta" });
      await confirmation.getByText(/inicio sea estrictamente posterior/u).waitFor();
      const response = admin.waitForResponse(value => value.url().endsWith(`/admin/users/${users.get("target")}/deactivate`) && value.request().method() === "POST");
      await confirmation.getByRole("button", { name: "Confirmar desactivación" }).click(); expect((await response).status()).toBe(200);
      await admin.getByText(/Cuenta desactivada\./u).waitFor(); await detail.getByRole("button", { name: "Activar cuenta" }).waitFor();
      await detail.getByRole("button", { name: "Cerrar ventana" }).click();
      await admin.getByText("No hay usuarios que coincidan con los filtros.").waitFor();
      await admin.getByRole("combobox", { name: "Estado" }).selectOption("inactive");
      await admin.getByRole("button", { name: "Ver cuenta de target Prueba" }).waitFor();
      expect((await db.owner.query("SELECT usr_active FROM public.users WHERE usr_id=$1", [users.get("target")])).rows[0].usr_active).toBe(false);
      expect((await db.owner.query("SELECT rsv_status,rsv_cancellation_origin FROM public.reservations WHERE rsv_id=$1", [reservation])).rows[0])
        .toEqual({ rsv_status: "cancelled", rsv_cancellation_origin: "account_deactivation" });
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("target")])).rows[0].cac_balance).toBe(40);
      expect((await db.owner.query("SELECT cmv_operation_type,cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id", [reservation])).rows)
        .toEqual([{ cmv_operation_type: "reservation_consumption", cmv_amount: 8 }, { cmv_operation_type: "reservation_refund", cmv_amount: 8 }]);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("target")])).rows[0].n).toBe(0);
      const session = await target.request.get(origin + "/api/v1/auth/session"); expect((await session.json()).authenticated).toBe(false);
      expect(errors).toEqual([]);
    } finally { await Promise.all(contexts.map(context => context.close())); }
  }, 60000);
});
