import { test, expect } from "@playwright/test";

test("protege navegación e historial y advierte al recargar", async ({ page }) => {
  const summary = { id: "1", name: "Ruta de prueba", difficulty: "easy", routeType: "linear", shortDescription: null,
    geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, offroadPercentage: null,
    hasGpx: false, publicationStatus: "unpublished", originEstablishmentId: "7", responsibleEstablishmentId: "7" };
  await page.route("**/api/v1/**", route => {
    const path = new URL(route.request().url()).pathname;
    const json = path.endsWith("/auth/session") ? { authenticated: true, user: { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" } }
      : path.endsWith("/routes/1") ? { ...summary, fullDescription: null, points: [] } : { items: [summary] };
    return route.fulfill({ json });
  });
  await page.goto("http://127.0.0.1:4178/");
  await page.getByRole("button", { name: "Opciones de cuenta de Gestor" }).click();
  await page.getByRole("link", { name: "Gestionar establecimiento" }).click();
  await page.getByRole("navigation", { name: "Gestión del establecimiento" }).getByRole("link", { name: "Rutas" }).click();
  await page.getByRole("button", { name: "Ver ruta Ruta de prueba" }).click();
  await page.getByRole("button", { name: "Editar datos generales" }).click();
  await page.locator("#edit-route-name").fill("Ruta modificada");
  await page.goBack();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Seguir editando" }).click();
  await expect(page.locator("#edit-route-name")).toHaveValue("Ruta modificada");
  const dialog = page.waitForEvent("dialog");
  const reload = page.reload();
  const warning = await dialog; expect(warning.type()).toBe("beforeunload"); await warning.accept();
  await reload;
  await page.getByRole("button", { name: "Ver ruta Ruta de prueba" }).click();
  await page.getByRole("button", { name: "Editar datos generales" }).click();
  await page.locator("#edit-route-name").fill("Cambio nuevo");
  await page.getByRole("link", { name: "Información", exact: true }).click();
  await page.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(/\/gestion\/establecimientos\/7\/informacion$/);
});
