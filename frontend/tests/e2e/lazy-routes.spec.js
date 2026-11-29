import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:4178" });

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({ json: path.endsWith("/session") ? { authenticated: false, user: null } : { items: [] } });
  });
});

for (const width of [1440, 390]) {
  test(`navegación pública y entrada directa a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    const navigation = page.getByRole("navigation", { name: "Navegación principal" });
    if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
    await expect(navigation).toBeVisible();
    await navigation.getByRole("link", { name: "Rutas" }).click();
    await expect(page).toHaveURL(/\/rutas$/);
    await expect(page.getByRole("heading", { name: "Rutas para disfrutar" })).toBeVisible();
    await page.reload();
    await expect(page.locator("main")).not.toBeEmpty();
    await page.goto("/admin/establecimientos");
    await expect(page.locator("main")).not.toBeEmpty();
    await expect(page.getByText("Cargando página…")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("recupera la carga de un módulo tras un fallo de red", async ({ page }) => {
  let failed = 0;
  await page.route("**/assets/RoutesPage-*.js", async (route) => { failed++; await route.abort(); });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Rutas" }).click();
  await expect(page.getByRole("alert")).toContainText("No se ha podido cargar esta página");
  expect(failed).toBeGreaterThan(0);
  await page.unroute("**/assets/RoutesPage-*.js");
  await page.getByRole("button", { name: "Recargar página" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Rutas para disfrutar" })).toBeVisible();
  await expect(page).toHaveURL(/\/rutas$/);
});

test("muestra el estado de carga durante la descarga de una página", async ({ page }) => {
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  await page.route("**/assets/RoutesPage-*.js", async (route) => { await waiting; await route.continue(); });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Rutas" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cargando página…" })).toBeVisible();
  release();
  await expect(page.getByRole("heading", { name: "Rutas para disfrutar" })).toBeVisible();
});
