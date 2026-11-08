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
  const password = "  contraseña ficticia 🔑  ";
  const cookieId = value => decodeURIComponent(value).slice(2).split(".")[0];
  const priorLogLevel = process.env.LOG_LEVEL;

  beforeAll(async () => {
    evidence = integrationEvidence(resultFile("login-browser-postgres", "frontend"), [
      ["test", new URL(import.meta.url)],
      ["page", new URL("../../src/features/auth/LoginPage/LoginPage.jsx", import.meta.url)],
      ["account", new URL("../../src/features/account/AccountPage/AccountPage.jsx", import.meta.url)],
      ["accountStyles", new URL("../../src/features/account/AccountPage/AccountPage.module.css", import.meta.url)],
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
          const { rows } = await db.owner.query("SELECT usr_id,usr_name,usr_phone FROM public.users WHERE usr_email=$1", [email]);
          for (const row of rows) expect(row).toMatchObject({ usr_name: "Eva ficticia", usr_phone: "+34 (000) 123-456" });
          const ids = rows.map(row => row.usr_id);
          await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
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
    });
  }, 30000);
});
