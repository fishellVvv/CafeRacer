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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I05.3 / IF-08 / Preview, Chrome, Express and PostgreSQL", () => {
  let db, restore, pool, store, api, vite, browser, origin, typeId, rideId, membershipId, membershipRequestId;
  const users = new Map(), venues = [], sessions = new Set(), types = [], blocks = [], marker = `if08-reservation-${randomUUID()}`;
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
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_usr_id=$1", [users.get("ordinary")]);
    const routeId = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status) VALUES ($1,'easy','linear','withdrawn') RETURNING rte_id", [marker])).rows[0].rte_id;
    await db.owner.query("INSERT INTO public.route_points(rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude) VALUES ($1,1,'departure',40,-3),($1,2,'arrival',41,-4)", [routeId]);
    rideId = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'Plaza','2099-06-02T12:00Z','2099-06-02T14:00Z',2,12,'2020-01-01T00:00Z','2099-06-02T10:00Z','published',false) RETURNING ord_id`, [venues[0], routeId, marker])).rows[0].ord_id;
    membershipId = (await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [users.get("ordinary")])).rows[0].mbr_id;
    membershipRequestId = (await db.owner.query(`INSERT INTO public.membership_requests(mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
      VALUES ($1,'monthly','confirmed','2020-01-01T12:00Z','2020-01-01T12:00Z',$2,1,1,'2020-01-01T12:00Z','2020-01-01','2020-02-01',1,10,10,10) RETURNING mrq_id`, [users.get("ordinary"),users.get("admin")])).rows[0].mrq_id;
    await db.owner.query(`INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
      VALUES ($1,$2,'monthly',(clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date-1,(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')+interval '1 month')::date)`, [membershipId,membershipRequestId]);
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
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id IN (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]))", [[...users.values()]]);
        const eventIds = (await db.owner.query("SELECT evt_id FROM public.events WHERE evt_title LIKE $1", [marker + "%"])).rows.map(row => row.evt_id);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_ord_id=$1", [rideId]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=$1", [rideId]);
        await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=$1", [membershipId]);
        await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=$1", [membershipRequestId]);
        await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=$1", [membershipId]);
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

  it("confirma una plaza desde IF-08 con sesión y PostgreSQL reales", async () => {
    const context = await browser.newContext(), page = await context.newPage(), errors = [], posts = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    page.on("request", req => { if (req.method() === "POST" && req.url().endsWith(`/api/v1/organized-rides/${rideId}/reservations`)) posts.push(req.url()); });
    try {
      const path = `/agenda/salidas/${rideId}`; await page.goto(origin + path);
      await page.getByRole("button", { name: "Reservar una plaza", exact: true }).click();
      const signIn = page.getByRole("dialog", { name: "Iniciar sesión para reservar", exact: true });
      await signIn.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.waitForURL(url => url.pathname === "/iniciar-sesion" && url.searchParams.get("returnTo") === path);
      await page.getByLabel("Correo electrónico", { exact: true }).fill(email("ordinary"));
      await page.getByLabel("Contraseña", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click(); await page.waitForURL(origin + path);
      await page.getByRole("button", { name: "Reservar una plaza" }).waitFor(); expect(posts).toHaveLength(0);
      await page.getByRole("button", { name: "Reservar una plaza" }).click();
      await page.getByText(/Coste consultado: 12 créditos/u).waitFor(); await page.getByRole("button", { name: "Confirmar una plaza" }).click();
      await page.getByRole("heading", { name: "Reserva confirmada", exact: true }).waitFor(); expect(posts).toHaveLength(1);
      const reservation = (await db.owner.query("SELECT rsv_id,rsv_usr_id,rsv_credits_spent FROM public.reservations WHERE rsv_ord_id=$1", [rideId])).rows[0];
      expect(reservation).toMatchObject({ rsv_usr_id: users.get("ordinary"), rsv_credits_spent: 12 });
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("ordinary")])).rows[0].cac_balance).toBe(88);
      const persisted = await page.evaluate(async id => (await fetch(`/api/v1/me/reservations/${id}`)).json(), reservation.rsv_id);
      expect(persisted).toMatchObject({ id: reservation.rsv_id, resourceType: "ride", resourceId: rideId, creditsSpent: 12 });
      await expect.poll(async () => (await page.request.get(origin + `/api/v1/organized-rides/${rideId}`)).json().then(result => result.availablePlaces)).toBe(1);
      await expect.poll(async () => page.locator("dt").filter({ hasText: "Plazas disponibles" }).locator("..").locator("dd").textContent()).toBe("1/2");
      await page.getByText("Saldo personal actual: 88 créditos.").waitFor();
      await page.goto(origin + "/cuenta/reservas");
      await page.getByRole("heading", { name: "Reservas", level: 1 }).waitFor();
      await page.getByRole("button", { name: `Ver detalle de la reserva ${reservation.rsv_id}` }).click();
      await page.getByRole("heading", { name: `Reserva Nº${String(reservation.rsv_id).padStart(3, "0")}` }).waitFor();
      await page.getByRole("button", { name: "Cancelar reserva" }).click();
      await page.getByRole("button", { name: "Confirmar cancelación" }).click();
      await page.getByText(/Reserva cancelada. El reintegro/u).waitFor();
      expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [reservation.rsv_id])).rows[0].rsv_status).toBe("cancelled");
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("ordinary")])).rows[0].cac_balance).toBe(100);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_refund'", [reservation.rsv_id])).rows[0].n).toBe(1);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60000);
});
