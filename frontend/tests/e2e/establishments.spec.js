import process from "node:process";
import { expect, test } from "@playwright/test";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";

import { startPublicFrontend } from "../support/public-frontend.js";

test.skip(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1", "Explicit isolated PostgreSQL activation required");
test.describe.configure({ mode: "serial" });
let db, frontend, fixtures;
test.beforeAll(async () => {
  db = await new PostgresSandbox().open(); fixtures = await db.load();
  frontend = await startPublicFrontend(db.config.app);
});
test.afterAll(async () => {
  try {
    if (frontend) await frontend.close();
    if (db?.before) { await db.cleanup(); await db.verifyRestored(); }
  } finally { if (db) await db.close(); }
});

for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  test(`${name}: public list → detail → cached return, nulls, empty services and direct errors`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const responses = [], exceptions = [], documents = [];
    page.on("response", response => { if (response.url().includes("/api/v1/")) responses.push({ path: new URL(response.url()).pathname, status: response.status() }); });
    page.on("request", request => { if (request.resourceType() === "document") documents.push(new URL(request.url()).pathname); });
    page.on("pageerror", error => exceptions.push(error.name));
    await page.goto(frontend.origin + "/establecimientos");
    const list = page.getByRole("list", { name: "Establecimientos", exact: true });
    await expect(list.getByRole("article")).toHaveCount(5);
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
    const hero = page.getByRole("region", { name: full.est_trade_name, exact: true });
    await expect(hero.getByText(full.est_description, { exact: true })).toBeVisible();
    for (const text of [full.est_opening_hours, full.est_contact_phone, full.est_contact_email, full.est_operational_notices]) await expect(page.getByText(text, { exact: true })).toBeVisible();
    const services = page.getByRole("list", { name: "Servicios del establecimiento" });
    await expect(services.getByRole("heading")).toHaveText(["Barra", "Terraza", "Lecturas"]);
    await expect(services.getByText(/^(No )?disponible$/iu)).toHaveCount(0);
    const navigation = page.getByRole("navigation", { name: "Navegación principal", includeHidden: true });
    await expect(navigation.getByRole("link", { name: "Establecimientos", includeHidden: true })).toHaveAttribute("aria-current", "page");
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() => {
      const loaded = [...document.fonts].filter(face => face.status === "loaded")
        .map(face => face.family.replace(/["']/gu, ""));
      return { antonio: loaded.includes("Antonio"), manrope: loaded.includes("Manrope") };
    });
    expect(fonts).toEqual({ antonio: true, manrope: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.getByRole("link", { name: /Volver a establecimientos/ }).click();
    await expect(list).toBeVisible(); expect(listReads()).toBe(readsBefore);
    expect(documents).toHaveLength(1);
    expect(await page.evaluate(() => window.__i015Document)).toBe("same-document");
    await list.locator(`a[href="/establecimientos/${fixtures.venues.nulls.est_id}"]`).click();
    await expect(page.getByRole("heading", { name: fixtures.venues.nulls.est_trade_name, level: 1 })).toBeVisible();
    for (const label of ["Horario", "Contacto", "Avisos del local"]) await expect(page.getByRole("heading", { name: label, exact: true })).toHaveCount(0);
    await expect(page.getByText(full.est_description, { exact: true })).toHaveCount(0);
    await expect(page.getByText("No hay servicios disponibles para este establecimiento.")).toBeVisible();
    await page.getByRole("link", { name: /Volver a establecimientos/ }).click();
    await list.locator(`a[href="/establecimientos/${fixtures.venues.empty.est_id}"]`).click();
    await expect(page.getByText("No hay servicios disponibles para este establecimiento.")).toBeVisible();
    for (const id of [fixtures.venues.inactive.est_id, "9223372036854775806"]) {
      await page.goto(frontend.origin + `/establecimientos/${id}`);
      await expect(page.getByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
      await expect(page.getByText(fixtures.venues.inactive.est_trade_name)).toHaveCount(0);
    }
    await page.goto(frontend.origin + "/establecimientos/01");
    await expect(page.getByRole("heading", { name: "Dirección de establecimiento no válida" })).toBeVisible();
    expect(exceptions).toEqual([]);
  });
}
