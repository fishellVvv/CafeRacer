// @vitest-environment node
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { installTestEnvironment } from "../../../backend/tests/support/postgres-target.js";
import { integrationEvidence } from "../../../backend/tests/support/integration-evidence.js";
import { resultFile } from "../../../backend/db/evidence.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-12 Chrome and isolated PostgreSQL", () => {
  let db, pool, store, api, vite, browser, context, origin, restore, evidence;
  const sessions = new Set(), requests = [];
  const email = "login-browser-" + randomUUID() + "@example.test";
  const updatedEmail = "updated-" + email, recoveredEmail = "recovered-" + email;
  const password = "  contraseña ficticia 🔑  ";
  const cookieId = value => decodeURIComponent(value).slice(2).split(".")[0];
  const priorLogLevel = process.env.LOG_LEVEL;

  beforeAll(async () => {
    evidence = integrationEvidence(resultFile("login-browser-postgres", "frontend"), [
      ["test", new URL(import.meta.url)],
      ["page", new URL("../../src/features/auth/LoginPage/LoginPage.jsx", import.meta.url)],
      ["account", new URL("../../src/features/account/AccountPage/AccountPage.jsx", import.meta.url)],
      ["accountStyles", new URL("../../src/features/account/AccountPage/AccountPage.module.css", import.meta.url)],
      ["summary", new URL("../../src/features/account/AccountSummaryPage/AccountSummaryPage.jsx", import.meta.url)],
      ["profile", new URL("../../src/features/account/ProfilePage/ProfilePage.jsx", import.meta.url)],
      ["profileTransport", new URL("../../src/features/account/ProfilePage/profile.js", import.meta.url)],
      ["profileStyles", new URL("../../src/features/account/ProfilePage/ProfilePage.module.css", import.meta.url)],
      ["emailChange", new URL("../../src/features/account/ProfilePage/EmailChange/EmailChange.jsx", import.meta.url)],
      ["emailTransport", new URL("../../src/features/account/ProfilePage/EmailChange/email-change.js", import.meta.url)],
      ["emailStyles", new URL("../../src/features/account/ProfilePage/EmailChange/EmailChange.module.css", import.meta.url)],
      ["credentialChange", new URL("../../src/features/account/ProfilePage/useCredentialChange.js", import.meta.url)],
      ["passwordChange", new URL("../../src/features/account/ProfilePage/PasswordChange/PasswordChange.jsx", import.meta.url)],
      ["passwordTransport", new URL("../../src/features/account/ProfilePage/PasswordChange/password-change.js", import.meta.url)],
      ["passwordStyles", new URL("../../src/features/account/ProfilePage/PasswordChange/PasswordChange.module.css", import.meta.url)],
      ["routes", new URL("../../src/app/App/App.jsx", import.meta.url)],
      ["login", new URL("../../src/features/auth/LoginPage/login.js", import.meta.url)],
      ["transport", new URL("../../src/features/auth/auth.js", import.meta.url)],
      ["session", new URL("../../src/features/auth/session.js", import.meta.url)],
      ["hook", new URL("../../src/features/auth/useSession.js", import.meta.url)],
      ["controls", new URL("../../src/app/App/PublicLayout/SessionControls/SessionControls.jsx", import.meta.url)],
      ["styles", new URL("../../src/features/auth/AuthForm.module.css", import.meta.url)],
    ]);
    await evidence.check("preflight: approved schema/privileges, caferacer_test only, empty functional and session tables", async () => {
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
      evidence.run.browser = browser.version(); context = await browser.newContext();
    });
  });
  afterAll(async () => {
    try {
      if (browser) await browser.close();
      if (vite) await vite.close();
      if (api) await new Promise(resolve => api.close(resolve));
      if (store) await store.close();
      if (pool) await pool.end();
      if (db?.before) {
        await db.owner.query("BEGIN");
        try {
          const { rows } = await db.owner.query("SELECT usr_id,usr_name,usr_phone FROM public.users WHERE usr_email=ANY($1::text[])", [[email, updatedEmail, recoveredEmail]]);
          for (const row of rows) {
            expect(["Eva ficticia", "Eva perfil 李"]).toContain(row.usr_name);
            expect(["+34 (000) 123-456", "+34 (000) ext. 9"]).toContain(row.usr_phone);
          }
          const ids = rows.map(row => row.usr_id);
          await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], ids]);
          await db.owner.query("COMMIT");
        } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
        evidence.run.database = await db.verifyRestored({ registeredUsers: true });
        evidence.run.technicalRowsRemaining = (await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n;
        expect(evidence.run.technicalRowsRemaining).toBe(0);
      }
    } finally {
      if (restore) restore();
      if (priorLogLevel === undefined) delete process.env.LOG_LEVEL; else process.env.LOG_LEVEL = priorLogLevel;
      if (db) await db.close(); evidence?.save();
    }
  });

  it("registers a fictitious fixture, authenticates with real cookies and recovers the persisted session on reload", async () => {
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.name));
    page.on("response", response => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith("/api/")) requests.push({ path, method: response.request().method(), status: response.status() });
    });
    await evidence.check("responsive login in 1440 and 390 px, local fonts and error focus, without overflow", async () => {
      evidence.run.viewports = [];
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(origin + "/iniciar-sesion");
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(await page.evaluate(() => document.fonts.check("16px Manrope") && document.fonts.check("32px Antonio"))).toBe(true);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        expect(await page.getByLabel("Correo electrónico").evaluate(el => el === document.activeElement)).toBe(true);
        evidence.run.viewports.push({ width, noOverflow: true, errorFocus: true, fontsLoaded: true });
      }
    });
    await evidence.check("real IF-11 fixture and implemented navigation to IF-12, without automatic authentication", async () => {
      await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Crear cuenta" }).click();
      for (const [label, value] of [["Nombre", "Eva ficticia"], ["Apellidos", "Prueba"], ["Teléfono", "+34 (000) 123-456"],
        ["Correo electrónico", email], ["Contraseña", password]]) await page.getByLabel(label, { exact: true }).fill(value);
      await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
      await page.getByRole("heading", { name: "Cuenta creada" }).waitFor();
      await page.getByRole("main").getByRole("link", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
    });
    let beforeCookie, afterCookie;
    await evidence.check("generic 401 for a real wrong password, followed by successful Argon2 login and SID/CSRF rotation", async () => {
      await page.getByLabel("Correo electrónico").fill(email);
      await page.getByLabel("Contraseña").fill("contraseña equivocada");
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("alert").filter({ hasText: "No se ha podido iniciar sesión con los datos facilitados." }).waitFor();
      beforeCookie = (await context.cookies()).find(cookie => cookie.name === "caferacer.sid");
      const old = (await db.owner.query("SELECT sess FROM public.http_sessions WHERE sid=$1", [cookieId(beforeCookie.value)])).rows[0].sess;
      expect(old.user).toBeUndefined();
      await page.getByLabel("Contraseña").fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("heading", { name: "Hola, Eva ficticia." }).waitFor();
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
    });
    await evidence.check("reload and a new page recover PostgreSQL session via GET only without extending activity or using persistent application storage", async () => {
      const snapshot = async () => (await db.owner.query("SELECT sess,expire FROM public.http_sessions WHERE sid=$1", [cookieId(afterCookie.value)])).rows[0];
      const before = await snapshot(), postCount = requests.filter(item => item.method === "POST").length;
      await page.reload(); await page.getByRole("heading", { name: "Hola, Eva ficticia." }).waitFor();
      const second = await context.newPage(); await second.goto(origin + "/cuenta");
      await second.getByRole("heading", { name: "Hola, Eva ficticia." }).waitFor();
      expect(await snapshot()).toEqual(before);
      expect(requests.filter(item => item.method === "POST")).toHaveLength(postCount);
      expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
      expect(errors).toEqual([]);
      evidence.run.requests = requests;
      evidence.run.realCookies = true; evidence.run.realPostgreSQL = true;
      evidence.run.backendModified = false;
      await second.close();
    });
    await evidence.check("a cached authenticated header cannot enter /cuenta after real server-side idle expiry", async () => {
      const nav = page.getByRole("navigation", { name: "Navegación principal" });
      await nav.getByRole("link", { name: "Establecimientos", exact: true }).click();
      await page.getByRole("heading", { name: "Nuestros establecimientos" }).waitFor();
      const id = cookieId(afterCookie.value);
      const data = (await db.owner.query("SELECT sess FROM public.http_sessions WHERE sid=$1", [id])).rows[0].sess;
      const idle = 14 * 24 * 60 * 60 * 1000, now = Date.now();
      data.createdAt = now - idle - 5000; data.authenticatedAt = data.createdAt;
      data.lastActivityAt = now - idle - 1000;
      await db.owner.query("UPDATE public.http_sessions SET sess=$1::json WHERE sid=$2", [JSON.stringify(data), id]);
      // The client still has authenticated cached data; entry must consult the server again.
      await nav.getByRole("link", { name: "Mi cuenta", exact: true }).click();
      await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
      expect(await page.getByText("Hola, Eva ficticia.").count()).toBe(0);
      expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [id])).rows).toHaveLength(0);
      await page.getByLabel("Correo electrónico").fill(email);
      await page.getByLabel("Contraseña").fill(password);
      await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await page.getByRole("heading", { name: "Hola, Eva ficticia." }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/cuenta");
      afterCookie = (await context.cookies()).find(cookie => cookie.name === "caferacer.sid");
      evidence.run.accountSessionExpiry = true;
    });
    await evidence.check("IF-14 real GET/PATCH, current CSRF, persistent profile and greeting, passive reads and responsive keyboard form", async () => {
      const snapshot = async () => (await db.owner.query("SELECT sess,expire FROM public.http_sessions WHERE sid=$1", [cookieId(afterCookie.value)])).rows[0];
      const before = await snapshot(), start = requests.length;
      await page.getByRole("link", { name: "Perfil", exact: true }).click();
      await page.getByRole("button", { name: "Editar perfil" }).waitFor();
      expect(new URL(page.url()).pathname).toBe("/cuenta/perfil");
      expect(await page.getByText(email, { exact: true }).isVisible()).toBe(true);
      expect(requests.slice(start).filter(item => item.path === "/api/v1/auth/session")).toHaveLength(1);
      expect(await snapshot()).toEqual(before);
      mkdirSync(new URL("./", resultFile("login-browser-postgres", "frontend")), { recursive: true });
      await page.getByRole("button", { name: "Editar perfil" }).click();
      await page.getByLabel("Nombre", { exact: true }).fill("  ");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      expect(await page.getByLabel("Nombre", { exact: true }).evaluate(el => el === document.activeElement)).toBe(true);
      await page.getByLabel("Nombre", { exact: true }).fill("Eva perfil 李");
      await page.getByLabel("Apellidos", { exact: true }).fill("Prueba Muñoz");
      await page.getByLabel("Teléfono", { exact: true }).fill("+34 (000) ext. 9");
      evidence.run.profileViewports = [];
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const input = page.getByLabel("Nombre", { exact: true });
        await input.focus(); await page.keyboard.press("Tab");
        expect(await page.getByLabel("Apellidos", { exact: true }).evaluate(el => el === document.activeElement)).toBe(true);
        expect((await input.boundingBox()).height).toBeGreaterThanOrEqual(width < 768 ? 48 : 40);
        await page.screenshot({ path: fileURLToPath(new URL(`./profile-${width}.png`, resultFile("login-browser-postgres", "frontend"))), fullPage: true });
        evidence.run.profileViewports.push({ width, noOverflow: true, fieldFocus: true, keyboardOrder: true });
      }
      const patch = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/users/me" && response.request().method() === "PATCH");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      expect((await patch).status()).toBe(200);
      expect((await patch).headers()["cache-control"]).toBe("no-store");
      await page.getByText("Perfil actualizado.", { exact: true }).waitFor();
      const after = await snapshot();
      expect(after.sess.user.name).toBe("Eva perfil 李");
      expect(after.sess.lastActivityAt).toBeGreaterThan(before.sess.lastActivityAt);
      expect(after.sess.authenticatedAt).toBe(before.sess.authenticatedAt);
      expect((await db.owner.query("SELECT usr_name,usr_last_name,usr_phone,usr_email FROM public.users WHERE usr_email=$1", [email])).rows)
        .toEqual([{ usr_name: "Eva perfil 李", usr_last_name: "Prueba Muñoz", usr_phone: "+34 (000) ext. 9", usr_email: email }]);
      await page.reload(); await page.getByRole("button", { name: "Editar perfil" }).waitFor();
      expect(await page.getByText("Eva perfil 李", { exact: true }).isVisible()).toBe(true);
      expect(await snapshot()).toEqual(after);
      await page.getByRole("link", { name: "Resumen", exact: true }).click();
      await page.getByRole("heading", { name: "Hola, Eva perfil 李." }).waitFor();
      await page.getByRole("link", { name: "Perfil", exact: true }).click();
      await page.getByRole("button", { name: "Editar perfil" }).waitFor();
      expect(requests.slice(start).filter(item => item.method === "PATCH")).toHaveLength(1);
      expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
      expect(errors).toEqual([]);
      evidence.run.profile = { persisted: true, passiveReads: true, activePatch: true, greetingUpdated: true, reload: true, noDuplicatePatch: true };
    });
    await evidence.check("visual logout uses current CSRF, deletes only its PostgreSQL session and updates login and public navigation", async () => {
      mkdirSync(new URL("./", resultFile("login-browser-postgres", "frontend")), { recursive: true });
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const button = page.getByRole("navigation", { name: "Navegación principal" }).getByRole("button", { name: "Cerrar sesión" });
        expect(await button.isVisible()).toBe(true);
        expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(48);
        await page.screenshot({ path: fileURLToPath(new URL(`./account-${width}.png`, resultFile("login-browser-postgres", "frontend"))), fullPage: true });
      }
      await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
      await page.getByText("Sesión cerrada.", { exact: true }).waitFor();
      await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      const nav = page.getByRole("navigation", { name: "Navegación principal" });
      expect(await nav.getByRole("link", { name: "Iniciar sesión" }).isVisible()).toBe(true);
      expect(await page.getByText("Hola, Eva ficticia.").count()).toBe(0);
      expect(await page.getByText(email, { exact: true }).count()).toBe(0);
      expect(await page.getByRole("button", { name: "Editar perfil" }).count()).toBe(0);
      expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
      expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [cookieId(afterCookie.value)])).rows).toHaveLength(0);
      expect((await context.cookies()).some(cookie => cookie.name === "caferacer.sid")).toBe(false);
      const old = await fetch(origin + "/api/v1/auth/session", { headers: { Cookie: "caferacer.sid=" + afterCookie.value } });
      expect(await old.json()).toEqual({ authenticated: false, user: null });
      expect(requests.filter(item => item.path === "/api/v1/auth/logout")).toEqual([
        { path: "/api/v1/auth/logout", method: "POST", status: 204 },
      ]);
      await page.reload(); await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      expect(await page.getByRole("button", { name: "Cerrar sesión", exact: true }).count()).toBe(0);
      evidence.run.visualLogout = true;
      evidence.run.accountEntry = true;
      evidence.run.profileLogout = true;
    });
  }, 30000);

  it("changes email from IF-14, revokes real sessions and safely recovers a committed POST with a lost browser response", async () => {
    const page = await context.newPage(), otherContext = await browser.newContext(), other = await otherContext.newPage();
    let posts = 0;
    page.on("request", request => { if (new URL(request.url()).pathname === "/api/v1/users/me/email-change" && request.method() === "POST") posts++; });
    const signIn = async (target, address) => {
      await target.goto(origin + "/iniciar-sesion");
      await target.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      await target.getByLabel("Correo electrónico", { exact: true }).fill(address);
      await target.getByLabel("Contraseña", { exact: true }).fill(password);
      await target.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await target.getByRole("heading", { name: "Hola, Eva perfil 李." }).waitFor();
    };
    const openForm = async () => {
      await page.getByRole("link", { name: "Perfil", exact: true }).click();
      await page.getByRole("button", { name: "Cambiar correo electrónico", exact: true }).click();
    };
    try {
      await evidence.check("IF-14 email form: responsive layout, error focus, keyboard and generic real wrong-password 403", async () => {
        await signIn(page, email); await signIn(other, email); await openForm();
        await page.getByRole("button", { name: "Confirmar cambio de correo" }).click();
        expect(await page.getByLabel("Nuevo correo electrónico").evaluate(el => el === document.activeElement)).toBe(true);
        await page.getByLabel("Nuevo correo electrónico").fill(updatedEmail);
        await page.getByLabel("Contraseña actual").fill("contraseña equivocada");
        const failure = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/users/me/email-change");
        await page.getByRole("button", { name: "Confirmar cambio de correo" }).click();
        expect((await failure).status()).toBe(403);
        await page.getByRole("alert").filter({ hasText: "Comprueba la contraseña actual y la sesión" }).waitFor();
        expect(await page.getByLabel("Contraseña actual").inputValue()).toBe("");
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => document.fonts.ready);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          await page.getByLabel("Nuevo correo electrónico").focus(); await page.keyboard.press("Tab");
          expect(await page.getByLabel("Contraseña actual").evaluate(el => el === document.activeElement)).toBe(true);
          expect((await page.getByLabel("Contraseña actual").boundingBox()).height).toBeGreaterThanOrEqual(width < 768 ? 48 : 40);
          await page.screenshot({ path: fileURLToPath(new URL(`./email-change-${width}.png`, resultFile("login-browser-postgres", "frontend"))), fullPage: true });
        }
      });
      await evidence.check("valid email change redirects with confirmation, clears the real cookie and invalidates both browser sessions", async () => {
        const before = (await db.owner.query("SELECT usr_id,usr_password_hash FROM public.users WHERE usr_email=$1", [email])).rows[0];
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [before.usr_id])).rows).toHaveLength(2);
        await page.getByLabel("Contraseña actual").fill(password);
        await page.getByRole("button", { name: "Confirmar cambio de correo" }).click();
        await page.getByText("El correo electrónico se ha actualizado. Vuelve a iniciar sesión con el nuevo correo.", { exact: true }).waitFor();
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
        expect((await context.cookies()).some(cookie => cookie.name === "caferacer.sid")).toBe(false);
        expect(await page.getByText(email, { exact: true }).count()).toBe(0);
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [before.usr_id])).rows).toHaveLength(0);
        expect((await db.owner.query("SELECT usr_email,usr_password_hash FROM public.users WHERE usr_id=$1", [before.usr_id])).rows[0])
          .toEqual({ usr_email: updatedEmail, usr_password_hash: before.usr_password_hash });
        await other.reload(); await other.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        await signIn(page, updatedEmail); expect(posts).toBe(2);
      });
      await evidence.check("controlled loss of a real committed 200 shows uncertainty; explicit session GET recovers anonymously without resending POST", async () => {
        await openForm();
        await page.getByLabel("Nuevo correo electrónico").fill(recoveredEmail);
        await page.getByLabel("Contraseña actual").fill(password);
        let acknowledged = false;
        await page.route("**/api/v1/users/me/email-change", async route => {
          const response = await route.fetch(); acknowledged = response.status() === 200;
          await route.abort("failed");
        });
        await page.getByRole("button", { name: "Confirmar cambio de correo" }).click();
        await page.getByText(/No se ha podido confirmar el cambio de correo/u).waitFor();
        expect(acknowledged).toBe(true); expect(posts).toBe(3);
        expect(await page.getByText(/El correo electrónico se ha actualizado/u).count()).toBe(0);
        expect(await page.getByText(updatedEmail, { exact: true }).count()).toBe(0);
        expect(await page.getByRole("form", { name: "Inicio de sesión" }).count()).toBe(0);
        const check = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/auth/session");
        await page.getByRole("button", { name: "Comprobar sesión", exact: true }).click();
        expect(await (await check).json()).toEqual({ authenticated: false, user: null });
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor(); expect(posts).toBe(3);
        await page.unroute("**/api/v1/users/me/email-change");
        expect((await db.owner.query("SELECT usr_id FROM public.users WHERE usr_email=$1", [recoveredEmail])).rows).toHaveLength(1);
        await page.getByLabel("Correo electrónico", { exact: true }).fill(recoveredEmail);
        await page.getByLabel("Contraseña", { exact: true }).fill(password);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("heading", { name: "Hola, Eva perfil 李." }).waitFor();
        expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
        await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
        await page.getByText("Sesión cerrada.", { exact: true }).waitFor();
        evidence.run.emailChange = { realPostgreSQL: true, confirmedChange: true, bothSessionsRevoked: true,
          viewports: [1440, 390], generic403: true, committedResponseLost: true, explicitGetRecovery: true,
          successfulPosts: 2, rejectedPosts: 1, automaticPostRetries: 0 };
      });
    } finally { await page.close(); await otherContext.close(); }
  }, 30000);

  it("changes password from IF-14 and recovers through GET after a real 204 acknowledgement is withheld", async () => {
    const page = await context.newPage(), otherContext = await browser.newContext(), other = await otherContext.newPage();
    const replacement = "  clave nueva e\u0301 ficticia 🔒  ", finalPassword = "  clave final e\u0301 ficticia 🔑  ";
    let posts = 0;
    page.on("request", request => { if (new URL(request.url()).pathname === "/api/v1/users/me/password-change" && request.method() === "POST") posts++; });
    const signIn = async target => {
      await target.goto(origin + "/iniciar-sesion"); await target.getByRole("form", { name: "Inicio de sesión" }).waitFor();
      await target.getByLabel("Correo electrónico", { exact: true }).fill(recoveredEmail);
      await target.getByLabel("Contraseña", { exact: true }).fill(password);
      await target.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
      await target.getByRole("heading", { name: "Hola, Eva perfil 李." }).waitFor();
    };
    const openForm = async () => {
      await page.getByRole("link", { name: "Perfil", exact: true }).click();
      await page.getByRole("button", { name: "Cambiar contraseña", exact: true }).click();
    };
    try {
      await evidence.check("IF-14 password form: mutually exclusive editing, generic real 403, cleared fields, keyboard and responsive presentation", async () => {
        await signIn(page); await signIn(other); await openForm();
        expect(await page.getByRole("button", { name: "Editar perfil" }).isDisabled()).toBe(true);
        expect(await page.getByRole("button", { name: "Cambiar correo electrónico" }).isDisabled()).toBe(true);
        await page.getByRole("button", { name: "Confirmar cambio de contraseña" }).click();
        expect(await page.getByLabel("Contraseña actual").evaluate(el => el === document.activeElement)).toBe(true);
        await page.getByLabel("Contraseña actual").fill("contraseña equivocada");
        await page.getByLabel("Contraseña nueva").fill(replacement);
        const failure = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/users/me/password-change");
        await page.getByRole("button", { name: "Confirmar cambio de contraseña" }).click();
        expect((await failure).status()).toBe(403);
        await page.getByRole("alert").filter({ hasText: "Comprueba la contraseña actual y la sesión" }).waitFor();
        expect(await page.getByLabel("Contraseña actual").inputValue()).toBe(""); expect(await page.getByLabel("Contraseña nueva").inputValue()).toBe("");
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => document.fonts.ready);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          await page.getByLabel("Contraseña actual").focus(); await page.keyboard.press("Tab");
          expect(await page.getByLabel("Contraseña nueva").evaluate(el => el === document.activeElement)).toBe(true);
          expect((await page.getByLabel("Contraseña nueva").boundingBox()).height).toBeGreaterThanOrEqual(width < 768 ? 48 : 40);
          await page.screenshot({ path: fileURLToPath(new URL(`./password-change-${width}.png`, resultFile("login-browser-postgres", "frontend"))), fullPage: true });
        }
      });
      await evidence.check("a real empty 204 updates only the hash, revokes both sessions, redirects with confirmation and requires the exact new password", async () => {
        const before = (await db.owner.query("SELECT * FROM public.users WHERE usr_email=$1", [recoveredEmail])).rows[0];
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
        await page.getByRole("button", { name: "Confirmar cambio de contraseña" }).click();
        expect((await changed).status()).toBe(204); expect(upstream).toEqual({ status: 204, bodyLength: 0 });
        await page.unroute("**/api/v1/users/me/password-change");
        await page.getByText("La contraseña se ha actualizado. Vuelve a iniciar sesión con tu nueva contraseña.", { exact: true }).waitFor();
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
        expect((await context.cookies()).some(cookie => cookie.name === "caferacer.sid")).toBe(false);
        const stored = (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [before.usr_id])).rows[0];
        expect(stored).toEqual({ ...before, usr_password_hash: expect.stringMatching(/^\$argon2id\$/u) });
        expect(stored.usr_password_hash).not.toBe(before.usr_password_hash);
        expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [before.usr_id])).rows).toHaveLength(0);
        await other.reload(); await other.getByRole("form", { name: "Inicio de sesión" }).waitFor();
        await page.getByLabel("Correo electrónico", { exact: true }).fill(recoveredEmail);
        await page.getByLabel("Contraseña", { exact: true }).fill(password);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("alert").filter({ hasText: "No se ha podido iniciar sesión con los datos facilitados." }).waitFor();
        await page.getByLabel("Contraseña", { exact: true }).fill(replacement);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("heading", { name: "Hola, Eva perfil 李." }).waitFor(); expect(posts).toBe(2);
      });
      await evidence.check("controlled loss of a committed 204 keeps the outcome uncertain; explicit GET and manual login recover without repeating the POST", async () => {
        await openForm(); await page.getByLabel("Contraseña actual").fill(replacement); await page.getByLabel("Contraseña nueva").fill(finalPassword);
        let acknowledged = false;
        await page.route("**/api/v1/users/me/password-change", async route => {
          const response = await route.fetch(); acknowledged = response.status() === 204; await route.abort("failed");
        });
        await page.getByRole("button", { name: "Confirmar cambio de contraseña" }).click();
        await page.getByText(/No se ha podido confirmar el cambio de contraseña/u).waitFor();
        expect(acknowledged).toBe(true); expect(posts).toBe(3);
        expect(await page.getByText(/La contraseña se ha actualizado/u).count()).toBe(0);
        expect(await page.getByRole("form", { name: "Inicio de sesión" }).count()).toBe(0);
        const check = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/auth/session");
        await page.getByRole("button", { name: "Comprobar sesión", exact: true }).click();
        expect(await (await check).json()).toEqual({ authenticated: false, user: null });
        await page.getByRole("form", { name: "Inicio de sesión" }).waitFor(); expect(posts).toBe(3);
        await page.unroute("**/api/v1/users/me/password-change");
        await page.getByLabel("Correo electrónico", { exact: true }).fill(recoveredEmail);
        await page.getByLabel("Contraseña", { exact: true }).fill(finalPassword);
        await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
        await page.getByRole("heading", { name: "Hola, Eva perfil 李." }).waitFor();
        expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
        await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click(); await page.getByText("Sesión cerrada.", { exact: true }).waitFor();
        evidence.run.passwordChange = { realPostgreSQL: true, empty204: true, bothSessionsRevoked: true, oldPasswordRejected: true,
          exactNewPasswordAccepted: true, viewports: [1440, 390], generic403: true, committedResponseLost: true,
          explicitGetRecovery: true, successfulPosts: 2, rejectedPosts: 1, automaticPostRetries: 0 };
      });
    } finally { await page.close(); await otherContext.close(); }
  }, 30000);
});
