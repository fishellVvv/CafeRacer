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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-12 Chrome and isolated PostgreSQL", () => {
  let db, pool, store, api, vite, browser, context, origin, restore;
  const requests = [];
  const sessions = new Set();
  const email = "login-browser-" + randomUUID() + "@example.test";
  const emailChangeAddress = "email-change-" + email, passwordChangeAddress = "password-change-" + email;
  const updatedEmail = "updated-" + email, recoveredEmail = "recovered-" + email;
  const membershipEmail = "membership-" + email, membershipAdminEmail = "admin-" + membershipEmail;
  const creditsManagerEmail = "manager-credits-" + email, creditsRecipientEmail = "recipient-credits-" + email, creditsAdminEmail = "admin-credits-" + email;
  const fixtureEmails = [email, emailChangeAddress, passwordChangeAddress, updatedEmail, recoveredEmail, membershipEmail, membershipAdminEmail, creditsManagerEmail, creditsRecipientEmail, creditsAdminEmail];
  const creditEstablishments = [];
  const password = "  contraseña ficticia 🔑  ";
  const cookieId = value => decodeURIComponent(value).slice(2).split(".")[0];
  const priorLogLevel = process.env.LOG_LEVEL;

  async function openAccountSection(page, name) {
    const navigation = page.getByRole("navigation", { name: "Navegación de Mi cuenta" });
    await navigation.waitFor();
    const toggle = navigation.getByRole("button", { name: /^Sección de Mi cuenta:/u });
    if (await toggle.isVisible()) await toggle.click();
    await navigation.getByRole("link", { name, exact: true }).click();
  }

  async function dismissSuccess(page, message) {
    const notice = page.getByText(message, { exact: true });
    await notice.waitFor();
    await page.getByRole("button", { name: "Cerrar notificación", exact: true }).click();
    await notice.waitFor({ state: "hidden" });
  }

  async function seedCredentialUser(address) {
    const { hashPassword } = await import("../../../backend/src/security/passwords.js");
    const { rows: [user] } = await db.owner.query(`INSERT INTO public.users
      (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
      VALUES ('Eva perfil 李','Prueba Muñoz','+34 000 999 999',$1,$2) RETURNING usr_id`, [address, await hashPassword(password)]);
    await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id) VALUES ($1)", [user.usr_id]);
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(0);
    restore = installTestEnvironment(db.config.app);
    process.env.LOG_LEVEL = "silent";
    ({ pool } = await import("../../../backend/src/db/pool.js"));
    expect((await pool.query("SELECT current_database() AS database,current_user AS role")).rows[0])
      .toEqual({ database: "caferacer_test", role: "caferacer_app" });
    api = httpServer(); api.listen(0, "127.0.0.1"); await once(api, "listening");
    vite = await createServer({ root: repoPath("frontend"), configFile: repoPath("frontend/vite.config.js"),
      logLevel: "silent", server: { host: "127.0.0.1", port: 0, open: false,
        proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } } });
    await vite.listen(); origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    const { sessionConfiguration } = await import("../../../backend/src/security/session-config.js");
    const { createSessionStore } = await import("../../../backend/src/security/sessions.js");
    const { createApp } = await import("../../../backend/src/app.js");
    store = createSessionStore(pool);
    const set = store.set.bind(store);
    store.set = (sid, data, callback) => { sessions.add(sid); set(sid, data, callback); };
    api.on("request", createApp({ sessionConfig: sessionConfiguration({
      SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin,
    }), sessionPool: pool, sessionStore: store }));
    browser = await chromium.launch({ channel: "chrome", headless: true });
     context = await browser.newContext();
  });
  afterAll(async () => {
    try {
      if (browser) await browser.close();
      if (vite) await vite.close();
      if (api) await new Promise(resolve => api.close(resolve));
      if (store) await store.close();
      if (pool) await pool.end();
      if (db?.before) {
        let ids = [];
        await db.owner.query("BEGIN");
        try {
          const { rows } = await db.owner.query("SELECT usr_id,usr_name,usr_phone FROM public.users WHERE usr_email=ANY($1::text[])", [fixtureEmails]);
          for (const row of rows) {
            expect(["Eva ficticia", "Eva perfil 李", "Socia REC-03", "Admin REC-03", "Gestor I04.5", "Beneficiaria I04.5", "Admin I04.5"]).toContain(row.usr_name);
            expect(["+34 000 123 456", "+34 (000) ext. 9", "+34 000", "+34 000 000 000", "+34 000 999 999"]).toContain(row.usr_phone);
          }
          ids = rows.map(row => row.usr_id);
          await db.owner.query(`DELETE FROM public.operation_records WHERE orc_cmv_id IN
            (SELECT cmv_id FROM public.credit_movements WHERE cmv_cac_id IN
              (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=ANY($2::bigint[])))`, [ids, creditEstablishments]);
          await db.owner.query("DELETE FROM public.operation_records WHERE orc_mbr_id IN (SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=ANY($1::bigint[]))", [ids]);
          await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id IN (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=ANY($2::bigint[]))", [ids, creditEstablishments]);
          await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id IN (SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=ANY($1::bigint[]))", [ids]);
          await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.memberships WHERE mbr_usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=ANY($2::bigint[])", [ids, creditEstablishments]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
          if (creditEstablishments.length) await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [creditEstablishments]);
          await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], ids]);
          await db.owner.query("COMMIT");
        } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
        await db.clearRequestLimits({ emails: fixtureEmails, actorIds: ids });
        await db.verifyRestored({ registeredUsers: true });
        const remainingSessions = (await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n;
        expect(remainingSessions).toBe(0);
      }
    } finally {
      if (restore) restore();
      if (priorLogLevel === undefined) delete process.env.LOG_LEVEL; else process.env.LOG_LEVEL = priorLogLevel;
      if (db) await db.close();
    }
  });

  it("IF-25/IF-29 credits through navigation, real HTTP/PostgreSQL and desktop/mobile Chrome", async () => {
    const { hashPassword } = await import("../../../backend/src/security/passwords.js");
    const hash = await hashPassword(password), users = [];
    for (const [name, address, role] of [["Gestor I04.5", creditsManagerEmail, "establishment_manager"],
      ["Beneficiaria I04.5", creditsRecipientEmail, null], ["Admin I04.5", creditsAdminEmail, "general_administrator"]]) {
      const id = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_administrative_role)
        VALUES ($1,'Prueba','+34 000',$2,$3,$4) RETURNING usr_id`, [name, address, hash, role])).rows[0].usr_id;
      users.push(id); await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id) VALUES ($1)", [id]);
    }
    const names = ["Créditos I04.5 · Centro", "Créditos I04.5 · Local inactivo"];
    for (const [index, name] of names.entries()) {
      const id = (await db.owner.query(`INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude)
        VALUES ($1,'Dirección de prueba',$2,37,-5) RETURNING est_id`, [name, index === 0])).rows[0].est_id;
      creditEstablishments.push(id); await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id) VALUES ($1)", [id]);
    }
    const [establishmentId, inactiveId] = creditEstablishments;
    await db.owner.query("UPDATE public.users SET usr_est_managed_id=$1 WHERE usr_id=$2", [establishmentId, users[0]]);
    const managerContext = await browser.newContext(), adminContext = await browser.newContext();
    const manager = await managerContext.newPage(), administrator = await adminContext.newPage();
    const errors = [], transfers = [], adjustments = [];
    for (const page of [manager, administrator]) page.on("pageerror", error => errors.push(error.name));
    manager.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/transfers")) transfers.push(request); });
    administrator.on("request", request => { if (request.method() === "POST" && /\/credits\/(?:increases|decreases)$/u.test(new URL(request.url()).pathname)) adjustments.push(request); });
    async function login(page, address) {
      await page.goto(origin + "/iniciar-sesion");
      await page.getByLabel("Correo electrónico", { exact: true }).fill(address); await page.getByLabel("Contraseña", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("heading", { name: "Resumen", exact: true }).waitFor();
    }
    async function capture(page, state, width) {
      await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: repoPath(`frontend/test-results/i045-${state}-${width}.png`), fullPage: true });
    }
    async function prepareAdjustment(amount, reason, comment, increase = true) {
      if (!increase) await administrator.getByLabel("Tipo de operación", { exact: true }).selectOption("decrease");
      await administrator.getByLabel("Cantidad de créditos", { exact: true }).fill(String(amount));
      await administrator.getByLabel("Motivo del ajuste", { exact: true }).selectOption(reason);
      await administrator.getByLabel("Comentario justificativo", { exact: true }).fill(comment);
      await administrator.getByRole("button", { name: "Revisar ajuste", exact: true }).click();
      await administrator.getByRole("button", { name: "Confirmar ajuste", exact: true }).waitFor();
    }
    try {
      await login(administrator, creditsAdminEmail);
      await administrator.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await administrator.getByRole("link", { name: "Administración general", exact: true }).click();
      await administrator.getByRole("navigation", { name: "Navegación de administración general" }).getByRole("link", { name: "Créditos" }).click();
      await administrator.getByLabel("Tipo de cuenta", { exact: true }).selectOption("establishment");
      await administrator.getByRole("button", { name: `Seleccionar ${names[0]}`, exact: true }).click();
      const fundedAccount = administrator.getByRole("dialog", { name: names[0], exact: true });
      const adjustment = administrator.getByRole("dialog", { name: "Ajustar créditos", exact: true });
      await fundedAccount.getByRole("region", { name: "Saldo disponible" }).getByText("0 créditos", { exact: true }).waitFor();
      await fundedAccount.getByRole("button", { name: "Ajustar créditos", exact: true }).click();
      await prepareAdjustment(1000, "promotion", "Dotación integrada I04.5");
      for (const width of [1440, 390]) await capture(administrator, "admin-review", width);
      await administrator.getByRole("button", { name: "Cancelar revisión", exact: true }).click(); expect(adjustments).toHaveLength(0);
      await administrator.getByRole("button", { name: "Revisar ajuste", exact: true }).click();
      const fundedResponse = administrator.waitForResponse(response => new URL(response.url()).pathname.endsWith("/credits/increases") && response.request().method() === "POST");
      await administrator.getByRole("button", { name: "Confirmar ajuste", exact: true }).click(); expect((await fundedResponse).status()).toBe(201);
      await administrator.getByRole("heading", { name: "Ajuste confirmado", exact: true }).waitFor(); expect(adjustments).toHaveLength(1);
      expect(adjustments[0].postDataJSON()).toEqual({ amount: 1000, reasonType: "promotion", comment: "Dotación integrada I04.5" });
      expect(adjustments[0].headers()["x-csrf-token"]).toMatch(/^[A-Za-z0-9_-]{43}$/u);

      await login(manager, creditsManagerEmail);
      await manager.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await manager.getByRole("link", { name: "Gestionar establecimiento" }).click();
      await manager.getByRole("navigation", { name: "Gestión del establecimiento" }).getByRole("link", { name: "Créditos promocionales" }).click();
      await manager.getByRole("region", { name: "Saldo promocional disponible", exact: true }).getByText("1000 créditos", { exact: true }).waitFor();
      await manager.getByRole("button", { name: "Transferir créditos", exact: true }).click();
      await manager.getByLabel("Correo electrónico exacto del beneficiario").fill(creditsRecipientEmail);
      const identified = manager.waitForResponse(response => new URL(response.url()).pathname.endsWith("/credits/recipients"));
      await manager.getByRole("button", { name: "Identificar", exact: true }).click();
      expect(await (await identified).json()).toEqual({ id: users[1], name: "Beneficiaria I04.5", lastName: "Prueba" });
      await manager.getByText(/Beneficiario identificado: Beneficiaria I04.5/u).waitFor();
      await manager.getByLabel("Cantidad de créditos", { exact: true }).fill("150");
      await manager.getByLabel("Concepto de la recompensa").fill("Recompensa integrada I04.5");
      for (const width of [1440, 390]) await capture(manager, "manager-form", width);
      await manager.getByRole("button", { name: "Transferir", exact: true }).click();
      for (const width of [1440, 390]) await capture(manager, "manager-review", width);
      let upstreamTransfer;
      await manager.route("**/api/v1/establishments/*/credits/transfers", async route => {
        const response = await route.fetch(); expect(response.status()).toBe(201); upstreamTransfer = await response.json(); await route.abort("failed");
      });
      await manager.getByRole("button", { name: "Confirmar", exact: true }).click();
      await manager.getByRole("button", { name: "Recuperar esta transferencia", exact: true }).waitFor();
      expect(transfers).toHaveLength(1); expect(await manager.getByRole("heading", { name: "Transferencia confirmada", exact: true }).count()).toBe(0);
      await capture(manager, "manager-uncertain", 1440);
      await manager.unroute("**/api/v1/establishments/*/credits/transfers");
      const recoveredResponse = manager.waitForResponse(response => new URL(response.url()).pathname.endsWith("/credits/transfers") && response.request().method() === "POST");
      await manager.getByRole("button", { name: "Recuperar esta transferencia", exact: true }).click();
      const recovered = await recoveredResponse; expect(recovered.status()).toBe(200); expect(await recovered.json()).toEqual(upstreamTransfer);
      await manager.getByText("Transferencia confirmada.", { exact: true }).waitFor();
      expect(transfers).toHaveLength(2); expect(transfers[1].postDataJSON()).toEqual(transfers[0].postDataJSON());
      for (const width of [1440, 390]) await capture(manager, "manager-confirmed", width);
      expect((await db.owner.query("SELECT cmv_direction,cmv_amount,cmv_balance_after FROM public.credit_movements WHERE cmv_transfer_operation_id=$1 ORDER BY cmv_direction", [upstreamTransfer.transferOperationId])).rows)
        .toEqual([{ cmv_direction: "credit", cmv_amount: 150, cmv_balance_after: 150 }, { cmv_direction: "debit", cmv_amount: 150, cmv_balance_after: 850 }]);
      expect((await db.owner.query(`SELECT count(*)::int AS n FROM public.operation_records record JOIN public.credit_movements movement ON movement.cmv_id=record.orc_cmv_id
        WHERE record.orc_operation_type='promotional_transfer' AND movement.cmv_transfer_operation_id=$1`, [upstreamTransfer.transferOperationId])).rows[0].n).toBe(1);
      await manager.goto(origin + `/gestion/establecimientos/${inactiveId}/creditos`);
      await manager.getByRole("alert").filter({ hasText: "Acceso denegado" }).waitFor(); await capture(manager, "manager-denied", 390);

      await adjustment.getByRole("button", { name: "Cerrar ventana" }).click();
      await fundedAccount.getByRole("button", { name: "Cerrar ventana" }).click();
      await administrator.getByRole("button", { name: `Seleccionar ${names[0]}`, exact: true }).click();
      await fundedAccount.getByRole("region", { name: "Saldo disponible" }).getByText("850 créditos", { exact: true }).waitFor();
      await fundedAccount.getByRole("button", { name: "Cerrar ventana" }).click();
      await administrator.getByRole("button", { name: `Seleccionar ${names[1]}`, exact: true }).click();
      const inactiveAccount = administrator.getByRole("dialog", { name: names[1], exact: true });
      await inactiveAccount.getByText(/Titular inactivo/u).waitFor();
      await inactiveAccount.getByRole("button", { name: "Ajustar créditos", exact: true }).click();
      await prepareAdjustment(100, "promotion", "Dotación local inactivo");
      await administrator.getByRole("button", { name: "Confirmar ajuste", exact: true }).click();
      await administrator.getByRole("heading", { name: "Ajuste confirmado", exact: true }).waitFor();
      for (const width of [1440, 390]) await capture(administrator, "admin-confirmed", width);
      await administrator.getByRole("button", { name: "Preparar otro ajuste", exact: true }).click();
      await prepareAdjustment(25, "correction", "Rectificación integrada incierta", false);
      await administrator.route("**/api/v1/admin/establishments/*/credits/decreases", async route => {
        const response = await route.fetch(); expect(response.status()).toBe(201); await route.abort("failed");
      });
      await administrator.getByRole("button", { name: "Confirmar ajuste", exact: true }).click();
      await administrator.getByRole("button", { name: "Consultar estado del ajuste", exact: true }).waitFor();
      expect(adjustments).toHaveLength(3); expect(await administrator.getByRole("heading", { name: "Ajuste confirmado", exact: true }).count()).toBe(0);
      await administrator.getByRole("button", { name: "Consultar estado del ajuste", exact: true }).click();
      await administrator.getByText(/Estos datos no confirman por sí solos/u).waitFor(); expect(adjustments).toHaveLength(3);
      for (const width of [1440, 390]) await capture(administrator, "admin-uncertain", width);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_est_id=$1", [inactiveId])).rows).toEqual([{ cac_balance: 75 }]);
      const readOnly = await adminContext.newPage();
      await readOnly.goto(origin + `/gestion/establecimientos/${establishmentId}/creditos`);
      await readOnly.getByText(/Consulta administrativa/u).waitFor(); expect(await readOnly.getByLabel("Cantidad de créditos", { exact: true }).count()).toBe(0); await readOnly.close();
      expect(errors).toEqual([]);
    } finally { await managerContext.close(); await adminContext.close(); }
  }, 60000);

  it("REC-03 requests, confirms and reads membership and credits through React, real HTTP and PostgreSQL", async () => {
    const personalContext = await browser.newContext(), administrativeContext = await browser.newContext();
    const person = await personalContext.newPage(), administrator = await administrativeContext.newPage(), errors = [], confirmations = [];
    for (const page of [person, administrator]) page.on("pageerror", error => errors.push(error.name));
    administrator.on("request", request => { if (new URL(request.url()).pathname.endsWith("/confirm") && request.method() === "POST") confirmations.push(request); });
    try {
      await person.goto(origin + "/registro?returnTo=%2Fcuenta%2Fmembresia");
      for (const [label, value] of [["Nombre", "Socia REC-03"], ["Apellidos", "Prueba"], ["Teléfono", "+34 000 000 000"],
        ["Correo electrónico", membershipEmail], ["Contraseña", password]]) await person.getByLabel(label, { exact: true }).fill(value);
      await person.getByRole("button", { name: "Crear cuenta", exact: true }).click();
      await person.getByText("Tu cuenta se ha creado correctamente. Todavía no has iniciado sesión.", { exact: true }).waitFor();
      await person.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      await person.getByLabel("Correo electrónico", { exact: true }).fill(membershipEmail); await person.getByLabel("Contraseña", { exact: true }).fill(password);
      await person.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await person.getByRole("heading", { name: "Membresía", exact: true }).waitFor();
      await person.getByRole("button", { name: "Solicitar membresía", exact: true }).click();
      const membershipRequest = person.getByRole("dialog", { name: "Solicitar membresía", exact: true });
      await membershipRequest.getByRole("radio", { name: /^6 meses/u }).check();
      await membershipRequest.getByRole("checkbox", { name: "Acepto las condiciones económicas y temporales mostradas.", exact: true }).check();
      const pendingResponse = person.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/membership-requests" && response.request().method() === "POST");
      await membershipRequest.getByRole("button", { name: "Solicitar membresía", exact: true }).click();
      const pendingHttp = await pendingResponse; expect(pendingHttp.status()).toBe(201); const pending = await pendingHttp.json();
      await person.getByText("Solicitud registrada. Permanece pendiente de confirmación administrativa.", { exact: true }).waitFor();
      const userId = (await db.owner.query("SELECT usr_id FROM public.users WHERE usr_email=$1", [membershipEmail])).rows[0].usr_id;
      expect((await db.owner.query("SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=$1", [userId])).rows).toEqual([]);

      // Isolated administrative fixture only; this is not the operational first-admin bootstrap.
      const { hashPassword } = await import("../../../backend/src/security/passwords.js");
      const adminId = (await db.owner.query(`INSERT INTO public.users
        (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_administrative_role)
        VALUES ('Admin REC-03','Prueba','+34 000',$1,$2,'general_administrator') RETURNING usr_id`, [membershipAdminEmail, await hashPassword(password)])).rows[0].usr_id;
      await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id) VALUES ($1)", [adminId]);
      await administrator.goto(origin + "/admin/membresias");
      await administrator.getByLabel("Correo electrónico", { exact: true }).fill(membershipAdminEmail); await administrator.getByLabel("Contraseña", { exact: true }).fill(password);
      await administrator.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await administrator.getByRole("heading", { name: "Solicitudes pendientes", exact: true }).waitFor();
      await administrator.getByRole("button", { name: "Revisar solicitud de Socia REC-03 Prueba" }).click();
      await administrator.getByRole("button", { name: "Revisar confirmación", exact: true }).click(); expect(confirmations).toHaveLength(0);
      const confirmedResponse = administrator.waitForResponse(response => new URL(response.url()).pathname === `/api/v1/admin/membership-requests/${pending.id}/confirm`);
      await administrator.getByRole("button", { name: "Confirmar membresía", exact: true }).click();
      const confirmedHttp = await confirmedResponse; expect(confirmedHttp.status()).toBe(200); const confirmed = await confirmedHttp.json();
      expect(confirmations).toHaveLength(1); expect(confirmations[0].postDataJSON()).toEqual({ conditionsVersion: pending.conditionsVersion });
      expect(confirmed).toMatchObject({ requestId: pending.id, plan: "semiannual", creditsAssigned: expect.any(Number) }); expect(confirmed.creditsAssigned).toBeGreaterThan(0);
      await administrator.getByRole("region", { name: "Membresía confirmada", exact: true }).waitFor();
      await administrator.getByText("No hay solicitudes pendientes en esta página.", { exact: true }).waitFor();

      const membershipResponse = person.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/memberships/me");
      await person.reload(); const own = await (await membershipResponse).json();
      expect(own).toMatchObject({ membership: { id: confirmed.membershipId, active: true, currentPeriod: { id: confirmed.periodId, startDate: confirmed.startDate, endDate: confirmed.endDate } }, pendingRequest: null });
      await person.getByText("Activa", { exact: true }).waitFor();
      const movementsResponse = person.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/credits/me/movements");
      await person.getByRole("navigation", { name: "Navegación de Mi cuenta" }).getByRole("link", { name: "Créditos", exact: true }).click();
      const movements = await (await movementsResponse).json(); expect(movements.items).toHaveLength(1);
      expect(movements.items[0]).toMatchObject({ operationType: "membership_allocation", amount: confirmed.creditsAssigned, balanceAfter: confirmed.creditsAssigned });
      await person.getByRole("region", { name: "Saldo disponible" }).getByText(`${new Intl.NumberFormat("es-ES").format(confirmed.creditsAssigned)} créditos`, { exact: true }).waitFor();
      const account = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [userId])).rows[0];
      expect(account.cac_balance).toBe(confirmed.creditsAssigned);
      expect((await db.owner.query("SELECT mpe_id FROM public.membership_periods WHERE mpe_mrq_id=$1", [pending.id])).rows).toEqual([{ mpe_id: confirmed.periodId }]);
      expect((await db.owner.query("SELECT orc_operation_type,orc_usr_responsible_id FROM public.operation_records WHERE orc_mbr_id=$1", [confirmed.membershipId])).rows)
        .toEqual([{ orc_operation_type: "confirm_membership", orc_usr_responsible_id: adminId }]);
      expect(errors).toEqual([]);
    } finally { await personalContext.close(); await administrativeContext.close(); }
  }, 30000);

  it("registers a fictitious fixture, authenticates with real cookies and recovers the persisted session on reload", async () => {
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.name));
    page.on("response", response => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith("/api/")) requests.push({ path, method: response.request().method(), status: response.status() });
    });
    {

      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(origin + "/iniciar-sesion");
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(await page.evaluate(() => document.fonts.check("16px Manrope") && document.fonts.check("32px Antonio"))).toBe(true);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        expect(await page.getByLabel("Correo electrónico").evaluate(el => el === document.activeElement)).toBe(true);

      }
    }
    {
      const login = page.getByRole("dialog", { name: "Iniciar sesión", exact: true });
      await login.getByRole("link", { name: "Regístrate", exact: true }).click();
      await page.waitForURL(origin + "/registro");
      const registration = page.getByRole("form", { name: "Registro de usuario", exact: true });
      for (const [label, value] of [["Nombre", "Eva ficticia"], ["Apellidos", "Prueba"], ["Teléfono", "+34 000 123 456"],
        ["Correo electrónico", email], ["Contraseña", password]]) await registration.getByLabel(label, { exact: true }).fill(value);
      const registrationResponse = page.waitForResponse(response =>
        response.request().method() === "POST" && new URL(response.url()).pathname === "/api/v1/users");
      await registration.getByRole("button", { name: "Crear cuenta", exact: true }).click();
      expect((await registrationResponse).status()).toBe(201);
      await page.getByText("Tu cuenta se ha creado correctamente. Todavía no has iniciado sesión.", { exact: true }).waitFor();
      await page.waitForURL(origin + "/iniciar-sesion");
      await login.getByRole("form", { name: "Inicio de sesión", exact: true }).waitFor();
      expect(requests.filter(item => item.method === "POST" && item.path === "/api/v1/auth/login")).toEqual([]);
    }
    let beforeCookie, afterCookie;
    {
      await page.getByLabel("Correo electrónico").fill(email);
      await page.getByLabel("Contraseña").fill("contraseña equivocada");
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("alert").filter({ hasText: "No se ha podido iniciar sesión con los datos facilitados." }).waitFor();
      beforeCookie = (await context.cookies()).find(cookie => cookie.name === "caferacer.sid");
      const old = (await db.owner.query("SELECT sess FROM public.http_sessions WHERE sid=$1", [cookieId(beforeCookie.value)])).rows[0].sess;
      expect(old.user).toBeUndefined();
      await page.getByLabel("Contraseña").fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("button", { name: "Opciones de cuenta de Eva ficticia" }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/cuenta");
      afterCookie = (await context.cookies()).find(cookie => cookie.name === "caferacer.sid");
      expect(afterCookie.value).not.toBe(beforeCookie.value);
      expect(afterCookie.httpOnly).toBe(true); expect(afterCookie.sameSite).toBe("Lax");
      expect(afterCookie.expires * 1000).toBeGreaterThan(Date.now());
      const row = (await db.owner.query("SELECT sess FROM public.http_sessions WHERE sid=$1", [cookieId(afterCookie.value)])).rows[0];
      expect(row.sess.csrfToken).not.toBe(old.csrfToken);
      expect(row.sess.user.name).toBe("Eva ficticia");
      expect(JSON.stringify(row.sess)).not.toContain(password);
      expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [cookieId(beforeCookie.value)])).rows).toHaveLength(0);
    }
    {
      const snapshot = async () => (await db.owner.query("SELECT sess,expire FROM public.http_sessions WHERE sid=$1", [cookieId(afterCookie.value)])).rows[0];
      const before = await snapshot(), postCount = requests.filter(item => item.method === "POST").length;
      await page.reload(); await page.getByRole("button", { name: "Opciones de cuenta de Eva ficticia" }).waitFor();
      const second = await context.newPage(); await second.goto(origin + "/cuenta");
      await second.getByRole("button", { name: "Opciones de cuenta de Eva ficticia" }).waitFor();
      expect(await snapshot()).toEqual(before);
      expect(requests.filter(item => item.method === "POST")).toHaveLength(postCount);
      expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
      expect(errors).toEqual([]);

      await second.close();
    }
    {
      const nav = page.getByRole("navigation", { name: "Navegación principal" });
      await page.getByRole("button", { name: "Menú principal" }).click();
      await nav.getByRole("link", { name: "Establecimientos", exact: true }).click();
      await page.getByRole("heading", { name: "Dónde nos encontramos", exact: true }).waitFor();
      const id = cookieId(afterCookie.value);
      const data = (await db.owner.query("SELECT sess FROM public.http_sessions WHERE sid=$1", [id])).rows[0].sess;
      const idle = 14 * 24 * 60 * 60 * 1000, now = Date.now();
      data.createdAt = now - idle - 5000; data.authenticatedAt = data.createdAt;
      data.lastActivityAt = now - idle - 1000;
      await db.owner.query("UPDATE public.http_sessions SET sess=$1::json WHERE sid=$2", [JSON.stringify(data), id]);
      // The client still has authenticated cached data; entry must consult the server again.
      await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
      await page.getByRole("link", { name: "Mi cuenta", exact: true }).click();
      await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
      expect(await page.getByRole("button", { name: "Opciones de cuenta de Eva ficticia" }).count()).toBe(0);
      expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [id])).rows).toHaveLength(0);
      await page.getByLabel("Correo electrónico").fill(email);
      await page.getByLabel("Contraseña").fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("button", { name: "Opciones de cuenta de Eva ficticia" }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/cuenta");
      afterCookie = (await context.cookies()).find(cookie => cookie.name === "caferacer.sid");

    }
    {
      const snapshot = async () => (await db.owner.query("SELECT sess,expire FROM public.http_sessions WHERE sid=$1", [cookieId(afterCookie.value)])).rows[0];
      const before = await snapshot(), start = requests.length;
      await openAccountSection(page, "Perfil");
      await page.getByRole("button", { name: "Editar perfil" }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/cuenta/perfil");
      expect(await page.getByText(email, { exact: true }).isVisible()).toBe(true);
      expect(requests.slice(start).filter(item => item.path === "/api/v1/auth/session")).toHaveLength(0);
      expect(await snapshot()).toEqual(before);

      await page.getByRole("button", { name: "Editar perfil", exact: true }).click();
      const editor = page.getByRole("dialog", { name: "Editar perfil", exact: true });
      const name = editor.getByLabel("Nombre", { exact: true });
      const lastName = editor.getByLabel("Apellidos", { exact: true });
      const save = editor.getByRole("button", { name: "Guardar", exact: true });
      await name.fill("  ");
      await save.click();
      expect(await name.evaluate(el => el === document.activeElement)).toBe(true);
      await name.fill("Eva perfil 李");
      await lastName.fill("Prueba Muñoz");
      await editor.getByLabel("Teléfono", { exact: true }).fill("+34 000 999 999");

      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await name.focus(); await page.keyboard.press("Tab");
        expect(await lastName.evaluate(el => el === document.activeElement)).toBe(true);
        expect((await name.boundingBox()).height).toBeGreaterThanOrEqual(width < 768 ? 48 : 40);

      }
      const patch = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/users/me" && response.request().method() === "PATCH");
      await save.click();
      expect((await patch).status()).toBe(200);
      expect((await patch).headers()["cache-control"]).toBe("no-store");
      await page.getByText("Perfil actualizado.", { exact: true }).waitFor();
      const after = await snapshot();
      expect(after.sess.user.name).toBe("Eva perfil 李");
      expect(after.sess.lastActivityAt).toBeGreaterThan(before.sess.lastActivityAt);
      expect(after.sess.authenticatedAt).toBe(before.sess.authenticatedAt);
      expect((await db.owner.query("SELECT usr_name,usr_last_name,usr_phone,usr_email FROM public.users WHERE usr_email=$1", [email])).rows)
        .toEqual([{ usr_name: "Eva perfil 李", usr_last_name: "Prueba Muñoz", usr_phone: "+34 000 999 999", usr_email: email }]);
      await page.reload(); await page.getByRole("button", { name: "Editar perfil" }).waitFor();
      expect(await page.getByRole("main").getByText("Eva perfil 李", { exact: true }).isVisible()).toBe(true);
      expect(await snapshot()).toEqual(after);
      await openAccountSection(page, "Resumen");
      await page.getByRole("button", { name: "Opciones de cuenta de Eva perfil 李" }).waitFor();
      await openAccountSection(page, "Perfil");
      await page.getByRole("button", { name: "Editar perfil" }).waitFor();
      expect(requests.slice(start).filter(item => item.method === "PATCH")).toHaveLength(1);
      expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
      expect(errors).toEqual([]);

    }
    {

      await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const button = page.getByRole("banner").getByRole("button", { name: "Cerrar sesión" });
        expect(await button.isVisible()).toBe(true);
        expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(48);

      }
      await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
      await page.getByText("Sesión cerrada.", { exact: true }).waitFor();
      const login = page.getByRole("dialog", { name: "Iniciar sesión", exact: true });
      await login.getByRole("form", { name: "Inicio de sesión", exact: true }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
      expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [cookieId(afterCookie.value)])).rows).toHaveLength(0);
      expect((await context.cookies()).some(cookie => cookie.name === "caferacer.sid")).toBe(false);
      const old = await fetch(origin + "/api/v1/auth/session", { headers: { Cookie: "caferacer.sid=" + afterCookie.value } });
      expect(await old.json()).toEqual({ authenticated: false, user: null });
      expect(requests.filter(item => item.path === "/api/v1/auth/logout")).toEqual([
        { path: "/api/v1/auth/logout", method: "POST", status: 204 },
      ]);
      await page.reload();
      await login.getByRole("form", { name: "Inicio de sesión", exact: true }).waitFor();
      await login.getByRole("button", { name: "Cerrar inicio de sesión", exact: true }).click();
      await login.waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Menú principal" }).click();
      const anonymousAccess = page.getByRole("banner").getByRole("link", { name: "Iniciar sesión", exact: true });
      await anonymousAccess.waitFor();
      expect(await page.getByRole("button", { name: "Opciones de cuenta de Eva ficticia" }).count()).toBe(0);
      expect(await page.getByText(email, { exact: true }).count()).toBe(0);
      expect(await page.getByRole("button", { name: "Editar perfil" }).count()).toBe(0);
      expect(await page.getByRole("button", { name: "Cerrar sesión", exact: true }).count()).toBe(0);

    }
  }, 30000);

  it("changes email from IF-14, revokes real sessions and safely recovers a committed POST with a lost browser response", async () => {
    await seedCredentialUser(emailChangeAddress);
    const context = await browser.newContext(), otherContext = await browser.newContext();
    const page = await context.newPage(), other = await otherContext.newPage();
    let posts = 0;
    page.on("request", request => { if (new URL(request.url()).pathname === "/api/v1/users/me/email-change" && request.method() === "POST") posts++; });
    const success = page.getByText(/El correo electrónico se ha actualizado/u);
    const signIn = async (target, address) => {
      const form = target.getByRole("form", { name: "Inicio de sesión", exact: true });
      await form.getByLabel("Correo electrónico", { exact: true }).fill(address);
      await form.getByLabel("Contraseña", { exact: true }).fill(password);
      await form.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await target.getByRole("button", { name: "Opciones de cuenta de Eva perfil 李" }).waitFor();
    };
    const openForm = async () => {
      await openAccountSection(page, "Perfil");
      await page.getByRole("button", { name: "Cambiar correo electrónico", exact: true }).click();
    };
    try {
      {
        await page.goto(origin + "/iniciar-sesion");
        await other.goto(origin + "/iniciar-sesion");
        await signIn(page, emailChangeAddress); await signIn(other, emailChangeAddress); await openForm();
        await page.getByRole("button", { name: "Confirmar" }).click();
        expect(await page.getByLabel("Nuevo correo electrónico").evaluate(el => el === document.activeElement)).toBe(true);
        await page.getByLabel("Nuevo correo electrónico").fill(updatedEmail);
        await page.getByLabel("Contraseña actual").fill("contraseña equivocada");
        const failure = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/users/me/email-change");
        await page.getByRole("button", { name: "Confirmar" }).click();
        expect((await failure).status()).toBe(403);
        await page.getByRole("alert").filter({ hasText: "Comprueba la contraseña actual y la sesión" }).waitFor();
        expect(await page.getByLabel("Contraseña actual").inputValue()).toBe("");
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => document.fonts.ready);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          await page.getByLabel("Nuevo correo electrónico").focus(); await page.keyboard.press("Tab");
          expect(await page.getByLabel("Contraseña actual").evaluate(el => el === document.activeElement)).toBe(true);
          expect((await page.getByLabel("Contraseña actual").boundingBox()).height).toBeGreaterThanOrEqual(width < 768 ? 48 : 40);

        }
      }
      {
        const before = (await db.owner.query("SELECT usr_id,usr_password_hash FROM public.users WHERE usr_email=$1", [emailChangeAddress])).rows[0];
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [before.usr_id])).rows).toHaveLength(2);
        await page.getByLabel("Contraseña actual").fill(password);
        await page.getByRole("button", { name: "Confirmar" }).click();
        await dismissSuccess(page, "El correo electrónico se ha actualizado. Vuelve a iniciar sesión con el nuevo correo.");
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
        expect((await context.cookies()).some(cookie => cookie.name === "caferacer.sid")).toBe(false);
        expect(await page.getByText(emailChangeAddress, { exact: true }).count()).toBe(0);
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [before.usr_id])).rows).toHaveLength(0);
        expect((await db.owner.query("SELECT usr_email,usr_password_hash FROM public.users WHERE usr_id=$1", [before.usr_id])).rows[0])
          .toEqual({ usr_email: updatedEmail, usr_password_hash: before.usr_password_hash });
        await other.reload(); await other.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        // Reloading the redirect would restore its success notice from the browser's history state.
        await signIn(page, updatedEmail); expect(posts).toBe(2);
      }
      {
        await openForm();
        expect(await success.count()).toBe(0);
        await page.getByLabel("Nuevo correo electrónico").fill(recoveredEmail);
        await page.getByLabel("Contraseña actual").fill(password);
        let acknowledged = false;
        await page.route("**/api/v1/users/me/email-change", async route => {
          const response = await route.fetch(); acknowledged = response.status() === 200;
          await route.abort("failed");
        });
        await page.getByRole("button", { name: "Confirmar" }).click();
        await page.getByText(/No se ha podido confirmar el cambio de correo/u).waitFor();
        expect(acknowledged).toBe(true); expect(posts).toBe(3);
        expect(await success.count()).toBe(0);
        expect(await page.getByText(updatedEmail, { exact: true }).count()).toBe(0);
        expect(await page.getByRole("form", { name: "Inicio de sesión" }).count()).toBe(0);

        const check = page.waitForResponse(response =>
          response.request().method() === "GET" && new URL(response.url()).pathname === "/api/v1/auth/session");
        await page.getByRole("button", { name: "Comprobar sesión", exact: true }).click();
        expect(await (await check).json()).toEqual({ authenticated: false, user: null });
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor(); expect(posts).toBe(3);
        await page.unroute("**/api/v1/users/me/email-change");
        expect((await db.owner.query("SELECT usr_id FROM public.users WHERE usr_email=$1", [recoveredEmail])).rows).toHaveLength(1);
        await page.getByLabel("Correo electrónico", { exact: true }).fill(recoveredEmail);
        await page.getByLabel("Contraseña", { exact: true }).fill(password);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("button", { name: "Opciones de cuenta de Eva perfil 李" }).waitFor();
        expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
        await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
        await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
        await page.getByText("Sesión cerrada.", { exact: true }).waitFor();

      }
    } finally { await context.close(); await otherContext.close(); }
  }, 30000);

  it("changes password from IF-14 and recovers through GET after a real 204 acknowledgement is withheld", async () => {
    await seedCredentialUser(passwordChangeAddress);
    const context = await browser.newContext(), otherContext = await browser.newContext();
    const page = await context.newPage(), other = await otherContext.newPage();
    const replacement = "  clave nueva e\u0301 ficticia 🔒  ", finalPassword = "  clave final e\u0301 ficticia 🔑  ";
    let posts = 0;
    page.on("request", request => { if (new URL(request.url()).pathname === "/api/v1/users/me/password-change" && request.method() === "POST") posts++; });
    const signIn = async target => {
      await target.goto(origin + "/iniciar-sesion"); await target.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      await target.getByLabel("Correo electrónico", { exact: true }).fill(passwordChangeAddress);
      await target.getByLabel("Contraseña", { exact: true }).fill(password);
      await target.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await target.getByRole("button", { name: "Opciones de cuenta de Eva perfil 李" }).waitFor();
    };
    const openForm = async () => {
      await openAccountSection(page, "Perfil");
      await page.getByRole("button", { name: "Cambiar contraseña", exact: true }).click();
    };
    try {
      {
        await signIn(page); await signIn(other); await openForm();
        expect(await page.getByRole("button", { name: "Editar perfil" }).isDisabled()).toBe(true);
        expect(await page.getByRole("button", { name: "Cambiar correo electrónico" }).isDisabled()).toBe(true);
        await page.getByRole("button", { name: "Confirmar" }).click();
        expect(await page.getByLabel("Contraseña actual").evaluate(el => el === document.activeElement)).toBe(true);
        await page.getByLabel("Contraseña actual").fill("contraseña equivocada");
        await page.getByLabel("Contraseña nueva").fill(replacement);
        const failure = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/users/me/password-change");
        await page.getByRole("button", { name: "Confirmar" }).click();
        expect((await failure).status()).toBe(403);
        await page.getByRole("alert").filter({ hasText: "Comprueba la contraseña actual y la sesión" }).waitFor();
        expect(await page.getByLabel("Contraseña actual").inputValue()).toBe(""); expect(await page.getByLabel("Contraseña nueva").inputValue()).toBe("");
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => document.fonts.ready);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          await page.getByLabel("Contraseña actual").focus(); await page.keyboard.press("Tab");
          expect(await page.getByLabel("Contraseña nueva").evaluate(el => el === document.activeElement)).toBe(true);
          expect((await page.getByLabel("Contraseña nueva").boundingBox()).height).toBeGreaterThanOrEqual(width < 768 ? 48 : 40);

        }
      }
      {
        const before = (await db.owner.query("SELECT * FROM public.users WHERE usr_email=$1", [passwordChangeAddress])).rows[0];
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [before.usr_id])).rows).toHaveLength(2);
        await page.getByLabel("Contraseña actual").fill(password); await page.getByLabel("Contraseña nueva").fill(replacement);
        // Chrome exposes no resource body for 204. Inspect the real upstream response,
        // then deliver it unchanged to the browser (one POST, no controlled response double).
        let upstream;
        await page.route("**/api/v1/users/me/password-change", async route => {
          const response = await route.fetch();
          upstream = { status: response.status(), bodyLength: (await response.body()).length };
          await route.fulfill({ response });
        });
        const changed = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/users/me/password-change");
        await page.getByRole("button", { name: "Confirmar" }).click();
        expect((await changed).status()).toBe(204); expect(upstream).toEqual({ status: 204, bodyLength: 0 });
        await page.unroute("**/api/v1/users/me/password-change");
        await dismissSuccess(page, "La contraseña se ha actualizado. Vuelve a iniciar sesión con tu nueva contraseña.");
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
        expect((await context.cookies()).some(cookie => cookie.name === "caferacer.sid")).toBe(false);
        const stored = (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [before.usr_id])).rows[0];
        expect(stored).toEqual({ ...before, usr_password_hash: expect.stringMatching(/^\$argon2id\$/u) });
        expect(stored.usr_password_hash).not.toBe(before.usr_password_hash);
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [before.usr_id])).rows).toHaveLength(0);
        await other.reload(); await other.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        await page.getByLabel("Correo electrónico", { exact: true }).fill(passwordChangeAddress);
        await page.getByLabel("Contraseña", { exact: true }).fill(password);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("alert").filter({ hasText: "No se ha podido iniciar sesión con los datos facilitados." }).waitFor();
        await page.getByLabel("Contraseña", { exact: true }).fill(replacement);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("button", { name: "Opciones de cuenta de Eva perfil 李" }).waitFor(); expect(posts).toBe(2);
      }
      {
        await openForm(); await page.getByLabel("Contraseña actual").fill(replacement); await page.getByLabel("Contraseña nueva").fill(finalPassword);
        let acknowledged = false;
        await page.route("**/api/v1/users/me/password-change", async route => {
          const response = await route.fetch(); acknowledged = response.status() === 204; await route.abort("failed");
        });
        await page.getByRole("button", { name: "Confirmar" }).click();
        await page.getByText(/No se ha podido confirmar el cambio de contraseña/u).waitFor();
        expect(acknowledged).toBe(true); expect(posts).toBe(3);
        expect(await page.getByText(/La contraseña se ha actualizado/u).count()).toBe(0);
        expect(await page.getByRole("form", { name: "Inicio de sesión" }).count()).toBe(0);

        const check = page.waitForResponse(response =>
          response.request().method() === "GET" && new URL(response.url()).pathname === "/api/v1/auth/session");
        await page.getByRole("button", { name: "Comprobar sesión", exact: true }).click();
        expect(await (await check).json()).toEqual({ authenticated: false, user: null });
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor(); expect(posts).toBe(3);
        await page.unroute("**/api/v1/users/me/password-change");
        await page.getByLabel("Correo electrónico", { exact: true }).fill(passwordChangeAddress);
        await page.getByLabel("Contraseña", { exact: true }).fill(finalPassword);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("button", { name: "Opciones de cuenta de Eva perfil 李" }).waitFor();
        expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
        await page.getByRole("button", { name: /Opciones de cuenta/u }).click();
        await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click(); await page.getByText("Sesión cerrada.", { exact: true }).waitFor();

      }
    } finally { await context.close(); await otherContext.close(); }
  }, 30000);
});
