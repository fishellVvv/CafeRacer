// @vitest-environment node
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import process from "node:process";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { beforeAll, beforeEach, afterAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { installTestEnvironment } from "../../../backend/tests/support/postgres-target.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I03.1 / R05F01,R05F06 / IF-01 → IF-02 → IF-03 with real Chrome, Express and PostgreSQL", () => {
  let db, fixtures, restore, pool, store, api, vite, browser, origin;
  const sessions = new Set(), traffic = [], oldLogLevel = process.env.LOG_LEVEL;
  const position = { latitude: 0, longitude: 0.123456789 };
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); fixtures = await db.load();
    expect(db.identity.version).toMatch(/^18\.6(?:\D|$)/u);
    const { full, tieA, tieB, inactive } = fixtures.venues;
    // An equatorial reference has a known arc of about 111.195 km per degree.
    // The inactive fixture is closer still, proving real SQL catalogue exclusion.
    for (const [id, longitude] of [[full.est_id, 2], [tieA.est_id, 1], [tieB.est_id, 3], [inactive.est_id, 0.2]]) {
      await db.owner.query("UPDATE public.establishments SET est_latitude=0,est_longitude=$1 WHERE est_id=$2", [longitude, id]);
    }
    restore = installTestEnvironment(db.config.app); process.env.LOG_LEVEL = "silent";
    ({ pool } = await import("../../../backend/src/db/pool.js"));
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
      traffic.push({ method: req.method, url: req.url, headers: { ...req.headers } });
      res.on("finish", () => { if (req.sessionID) sessions.add(req.sessionID); }); app(req, res);
    });
    browser = await chromium.launch({ channel: "chrome", headless: true });
    await mkdir(repoPath("frontend/test-results"), { recursive: true });
    process.stdout.write(`Isolated integration: ${db.identity.database}, ${db.identity.role}, PostgreSQL ${db.identity.version}, Chrome ${browser.version()}\n`);
  }, 20000);
  beforeEach(async () => { await db.setActive(true); });
  afterAll(async () => {
    try {
      await browser?.close(); await vite?.close(); if (api) await new Promise(resolve => api.close(resolve));
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.cleanup(); await db.clearRequestLimits(); await db.verifyRestored();
      }
    } finally {
      restore?.(); if (oldLogLevel === undefined) delete process.env.LOG_LEVEL; else process.env.LOG_LEVEL = oldLogLevel;
      await db?.close();
    }
  });

  it.each([1440, 390])("verifies home, native location permissions, catalogue updates, privacy and accessibility at %i px", async width => {
    const before = await db.snapshot(["establishments"]);
    const context = await browser.newContext({ viewport: { width, height: 900 }, geolocation: position });
    await context.grantPermissions(["geolocation"], { origin });
    // Count native calls without retaining their arguments or location results.
    await context.addInitScript(() => {
      window.__i031Probe = { locations: 0, watches: 0, storageWrites: 0 };
      if (navigator.geolocation) {
        const locate = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
        const watch = navigator.geolocation.watchPosition.bind(navigator.geolocation);
        navigator.geolocation.getCurrentPosition = (...args) => { window.__i031Probe.locations++; return locate(...args); };
        navigator.geolocation.watchPosition = (...args) => { window.__i031Probe.watches++; return watch(...args); };
      }
      const store = Storage.prototype.setItem;
      Storage.prototype.setItem = function (...args) { window.__i031Probe.storageWrites++; return store.apply(this, args); };
    });
    const page = await context.newPage(), cdp = await context.newCDPSession(page), errors = [], requests = [];
    const unavailableGalleries = new Set();
    const { targetInfo: { browserContextId } } = await cdp.send("Target.getTargetInfo");
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() !== "error") return;
      const path = new URL(message.location().url || origin, origin).pathname;
      if (/^Failed to load resource: the server responded with a status of 404\b/u.test(message.text()) && unavailableGalleries.has(path)) return;
      errors.push(`${message.text()} ${path}`);
    });
    page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) requests.push(request); });
    const list = page.getByRole("list", { name: "Establecimientos", exact: true });
    const proximity = page.getByRole("region", { name: "Encuentra el más cercano" });
    const result = proximity.getByRole("link", { name: /^Ver establecimiento: /u });
    const search = page.getByRole("button", { name: "Buscar cerca de mí", exact: true });
    async function inspect(stage) {
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
      await page.screenshot({ path: repoPath(`frontend/test-results/i031-${stage}-${width}.png`), fullPage: true });
      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
    }
    const nativeCalls = () => page.evaluate(() => window.__i031Probe.locations);
    try {
      await page.goto(origin);
      const login = page.getByRole("link", { name: "Iniciar sesión", exact: true, includeHidden: true });
      await login.waitFor({ state: "attached" });
      if (width !== 390) expect(await login.isVisible()).toBe(true);
      expect(await page.getByRole("heading", { name: "Ride. Coffee. Repeat.", level: 1 }).count()).toBe(1);
      expect(await page.getByText(/Descubre establecimientos, rutas y actividades/u).count()).toBe(1);
      expect(await page.getByText(/^Próximamente/u).count()).toBe(0);
      expect(await page.getByRole("region", { name: "Explora CafeRacer" }).getByRole("link", { name: "Explorar rutas", exact: true }).getAttribute("href")).toBe("/rutas");
      expect(await page.getByRole("link", { name: "Ver agenda", exact: true }).getAttribute("href")).toBe("/agenda");
      expect(await page.getByRole("link", { name: "Ver merchandising", exact: true }).getAttribute("href")).toBe("/merchandising");
      expect(await page.getByRole("link", { name: "Nuestros eventos", exact: true }).getAttribute("href")).toBe("/agenda");
      expect(await nativeCalls()).toBe(0); await inspect("home");
      await page.keyboard.press("Tab");
      expect(await page.getByRole("link", { name: "Saltar al contenido" }).evaluate(link => link === document.activeElement)).toBe(true);
      await page.keyboard.press("Enter"); expect(await page.evaluate(() => document.activeElement.id)).toBe("contenido");
      await page.keyboard.press("Tab");
      expect(await page.getByRole("region", { name: "Ride. Coffee. Repeat." }).getByRole("link", { name: "Explorar rutas" }).evaluate(link => link === document.activeElement)).toBe(true);
      expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)).not.toBe("none");
      if (width === 390) {
        const menu = page.getByRole("button", { name: "Menú principal" });
        await menu.click();
        expect(await login.isVisible()).toBe(true);
        await menu.click();
      }
      await page.getByRole("link", { name: "Explorar establecimientos", exact: true }).focus();
      const loaded = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/establishments" && response.status() === 200);
      await page.keyboard.press("Enter"); const catalogue = await (await loaded).json(); await list.waitFor();
      expect(catalogue.items).toHaveLength(5);
      expect(catalogue.items.map(item => item.id)).not.toContain(fixtures.venues.inactive.est_id);
      expect(await list.locator("a").evaluateAll(links => links.map(link => link.getAttribute("href"))))
        .toEqual(catalogue.items.map(item => `/establecimientos/${item.id}`));
      expect(await nativeCalls()).toBe(0); await inspect("catalogue");
      await search.focus(); await page.keyboard.press("Enter"); await result.waitFor();
      expect(await nativeCalls()).toBe(1);
      expect(await result.getAttribute("href")).toBe(`/establecimientos/${fixtures.venues.tieA.est_id}`);
      // 0.876543211 degrees along the equator is approximately 97.5 km.
      expect(await proximity.getByText("Distancia aproximada: 97,5 km.", { exact: true }).count()).toBe(1);
      await inspect("nearest");
      await result.click(); await page.getByRole("heading", { name: fixtures.venues.tieA.est_trade_name, level: 1 }).waitFor();
      expect(new URL(page.url()).pathname).toBe(`/establecimientos/${fixtures.venues.tieA.est_id}`);
      await page.getByRole("link", { name: /Volver a establecimientos/u }).click(); await list.waitFor();

      await cdp.send("Browser.setPermission", { permission: { name: "geolocation" }, setting: "denied", origin, browserContextId });
      expect(await page.evaluate(async () => (await navigator.permissions.query({ name: "geolocation" })).state)).toBe("denied");
      await search.click(); await page.getByRole("alert").filter({ hasText: "No has autorizado" }).waitFor();
      expect(await list.getByRole("link").count()).toBe(5); expect(await result.count()).toBe(0);
      await inspect("denied");
      await cdp.send("Browser.setPermission", { permission: { name: "geolocation" }, setting: "granted", origin, browserContextId });
      await context.setGeolocation(null);
      await search.click(); await page.getByRole("alert").filter({ hasText: "ubicación utilizable" }).waitFor({ timeout: 15000 });
      expect(await list.getByRole("link").count()).toBe(5); expect(await result.count()).toBe(0);
      await context.setGeolocation(position);

      // Refresh naturally via a public-route return after the existing 60-second
      // cache lifetime, without exposing or changing the application's QueryClient.
      await page.clock.install();
      await page.getByRole("banner").getByRole("link", { name: "CafeRacer · Inicio", exact: true }).click();
      await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [fixtures.venues.tieA.est_id]);
      unavailableGalleries.add(`/api/v1/establishments/${fixtures.venues.tieA.est_id}/images`);
      await page.clock.fastForward(61000);
      await page.getByRole("link", { name: "Explorar establecimientos", exact: true }).click();
      await page.getByRole("region", { name: "Dónde nos encontramos" }).getByRole("status")
        .filter({ hasText: "4 establecimientos disponibles" }).waitFor({ state: "attached" });
      expect(await result.count()).toBe(0); expect(await list.locator(`a[href="/establecimientos/${fixtures.venues.tieA.est_id}"]`).count()).toBe(0);
      expect(await nativeCalls()).toBe(3);
      await search.click(); await result.waitFor();
      expect(await result.getAttribute("href")).toBe(`/establecimientos/${fixtures.venues.full.est_id}`);
      await page.getByRole("banner").getByRole("link", { name: "CafeRacer · Inicio", exact: true }).click();
      await db.setActive(false);
      for (const id of db.activeIds()) unavailableGalleries.add(`/api/v1/establishments/${id}/images`);
      await page.clock.fastForward(61000);
      await page.getByRole("link", { name: "Explorar establecimientos", exact: true }).click();
      await page.getByRole("heading", { name: "Todavía no hay establecimientos disponibles", exact: true }).waitFor();
      expect(await result.count()).toBe(0); await search.click();
      await page.getByText("No hay establecimientos activos disponibles para buscar por proximidad.", { exact: true }).waitFor();
      expect(await nativeCalls()).toBe(4); await inspect("empty");

      const persistent = await page.evaluate(async () => ({ local: Object.entries(localStorage), session: Object.entries(sessionStorage),
        databases: await indexedDB.databases(), caches: await caches.keys(), history: JSON.stringify(history.state), probe: window.__i031Probe }));
      expect(persistent.local).toEqual([]); expect(persistent.session).toEqual([]); expect(persistent.databases).toEqual([]); expect(persistent.caches).toEqual([]);
      expect(persistent.probe).toEqual({ locations: 4, watches: 0, storageWrites: 0 });
      expect(persistent.history).not.toContain(String(position.longitude)); expect(await context.cookies()).toEqual([]);
      const requestData = await Promise.all(requests.map(async request => ({ method: request.method(), url: request.url(), body: request.postData(), headers: await request.allHeaders() })));
      expect(requestData.every(request => request.method === "GET" && request.body === null &&
        (new URL(request.url).search === "" || new URL(request.url).pathname === "/api/v1/activities" && new URL(request.url).search === "?type=all"))).toBe(true);
      expect(traffic.filter(request => request.method !== "GET" || !/^\/api\/v1\/(?:auth\/session|establishments(?:\/[1-9]\d*(?:\/images)?)?|activities\?type=all|(?:events|organized-rides)\/[1-9]\d*)$/u.test(request.url))
        .map(request => ({ method: request.method, path: new URL(request.url, origin).pathname }))).toEqual([]);
      expect(JSON.stringify([requestData, traffic])).not.toMatch(/0\.123456789|0\.123457|latitude|longitude/iu);
      expect(errors).toEqual([]);
      await db.setActive(true); expect(await db.snapshot(["establishments"])).toEqual(before);
    } finally { await context.close(); }
  }, 90000);
});
