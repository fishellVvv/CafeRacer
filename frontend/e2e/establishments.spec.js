import process from "node:process";
import { expect, test } from "@playwright/test";
import { PostgresSandbox } from "../../backend/tests/support/postgres-sandbox.mjs";
import { integrationEvidence } from "../../backend/tests/support/integration-evidence.mjs";
import { repoPath } from "../../backend/tests/support/paths.mjs";
import { startPublicFrontend } from "../tests/support/public-frontend.mjs";

test.skip(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1", "Explicit isolated PostgreSQL activation required");
test.describe.configure({ mode: "serial" });
let db, frontend, fixtures, evidence;
test.beforeAll(async () => {
  evidence = integrationEvidence(repoPath("frontend/tests/evidence/establishments-browser.results.json"), [
    ["test", repoPath("frontend/e2e/establishments.spec.js")],
    ["fixtures", repoPath("backend/tests/support/establishments-fixtures.mjs")],
    ["sandbox", repoPath("backend/tests/support/postgres-sandbox.mjs")],
  ]);
  evidence.run.rendering = "Real headless Google Chrome; isolated browser contexts; genuine Vite/Express/PostgreSQL";
  await evidence.check("Preflight, committed fixtures and temporary servers", async () => {
    db = await new PostgresSandbox().open(); fixtures = await db.load();
    frontend = await startPublicFrontend(db.config.app);
  });
});
test.afterAll(async () => {
  try {
    if (frontend) await frontend.close();
    if (db?.before) { await db.cleanup(); evidence.run.database = await db.verifyRestored(); }
  } finally { if (db) await db.close(); evidence?.save(); }
});
test.afterEach(async ({ browserName }, info) => {
  if (evidence && info.status !== info.expectedStatus) evidence.run.cases.push({
    name: info.title, passed: false, errorType: "BrowserTestFailure", browserName,
  });
});

for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  test(`${name}: public list → detail → cached return, nulls, empty services and direct errors`, async ({ page, browser }) => {
    await evidence.check(name, async () => {
      await page.setViewportSize(viewport);
      const responses = [], exceptions = [], documents = [];
      page.on("response", response => { if (response.url().includes("/api/v1/")) responses.push({ path: new URL(response.url()).pathname, status: response.status() }); });
      page.on("request", request => { if (request.resourceType() === "document") documents.push(new URL(request.url()).pathname); });
      page.on("pageerror", error => exceptions.push(error.name));
      await page.goto(frontend.origin + "/establecimientos");
      const list = page.getByRole("list", { name: "Establecimientos", exact: true });
      await expect(list.getByRole("listitem")).toHaveCount(5);
      await expect(list.getByText(fixtures.venues.inactive.est_trade_name)).toHaveCount(0);
      await expect(page.getByRole("main")).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeFocused();
      await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeInViewport();
      const full = fixtures.venues.full;
      const listReads = () => responses.filter(r => r.path === "/api/v1/establishments" && r.status === 200).length;
      const readsBefore = listReads();
      await page.evaluate(() => { window.__i015Document = "same-document"; });
      await list.locator(`a[href="/establecimientos/${full.est_id}"]`).click();
      await expect(page.getByRole("heading", { name: full.est_trade_name, level: 1 })).toBeVisible();
      await expect(page).toHaveURL(frontend.origin + `/establecimientos/${full.est_id}`);
      for (const text of [full.est_description, full.est_opening_hours, full.est_contact_phone, full.est_contact_email, full.est_operational_notices]) await expect(page.getByText(text, { exact: true })).toBeVisible();
      const services = page.getByRole("list", { name: "Servicios del establecimiento" });
      await expect(services.getByRole("heading")).toHaveText(["Barra", "Barra", "Terraza", fixtures.types.coffee.stp_name, "Lecturas"]);
      await expect(services.getByText("No disponible", { exact: true })).toHaveCount(2);
      await expect(page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Establecimientos" })).toHaveAttribute("aria-current", "page");
      await page.evaluate(() => document.fonts.ready);
      const fonts = await page.evaluate(() => {
        const loaded = [...document.fonts].filter(face => face.status === "loaded")
          .map(face => face.family.replace(/["']/gu, ""));
        return { antonio: loaded.includes("Antonio"), manrope: loaded.includes("Manrope") };
      });
      expect(fonts).toEqual({ antonio: true, manrope: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: repoPath(`frontend/tests/evidence/establishments-${name}.png`), fullPage: true });
      await page.getByRole("link", { name: /Volver a establecimientos/ }).click();
      await expect(list).toBeVisible(); expect(listReads()).toBe(readsBefore);
      expect(documents).toHaveLength(1);
      expect(await page.evaluate(() => window.__i015Document)).toBe("same-document");
      await list.locator(`a[href="/establecimientos/${fixtures.venues.nulls.est_id}"]`).click();
      await expect(page.getByRole("heading", { name: fixtures.venues.nulls.est_trade_name, level: 1 })).toBeVisible();
      for (const label of ["Horario", "Contacto", "Avisos del establecimiento"]) await expect(page.getByRole("heading", { name: label, exact: true })).toHaveCount(0);
      await expect(page.getByText(full.est_description, { exact: true })).toHaveCount(0);
      await expect(page.getByText("No disponible", { exact: true })).toBeVisible();
      await page.getByRole("link", { name: /Volver a establecimientos/ }).click();
      await list.locator(`a[href="/establecimientos/${fixtures.venues.empty.est_id}"]`).click();
      await expect(page.getByText("No hay servicios informados para este establecimiento.")).toBeVisible();
      for (const id of [fixtures.venues.inactive.est_id, "9223372036854775806"]) {
        await page.goto(frontend.origin + `/establecimientos/${id}`);
        await expect(page.getByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
        await expect(page.getByText(fixtures.venues.inactive.est_trade_name)).toHaveCount(0);
      }
      await page.goto(frontend.origin + "/establecimientos/01");
      await expect(page.getByRole("heading", { name: "Dirección de establecimiento no válida" })).toBeVisible();
      expect(exceptions).toEqual([]);
      evidence.run[name] = { browser: browser.version(), viewport, fonts, noHorizontalOverflow: true,
        spaReturnWithoutDocumentReload: true, cachedListReturn: true, responses, unhandledExceptions: exceptions };
    });
  });
}
