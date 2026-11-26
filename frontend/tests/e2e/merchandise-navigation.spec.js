import { expect, test } from "@playwright/test";

test("conserva filtros, foco e historial al abrir y cerrar la ficha", async ({ page }) => {
  const products = Array.from({ length: 12 }, (_, index) => ({ id: String(index + 1), name: `Camiseta ${index + 1}`, category: "clothing", priceEur: "29.90", primaryImageFileId: String(index + 100) }));
  await page.setViewportSize({ width: 390, height: 800 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.route("**/api/v1/images/**", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" />' }));
  await page.route("**/api/v1/merchandise**", route => {
    const url = new URL(route.request().url()), id = url.pathname.split("/")[4];
    const item = products.find(product => product.id === id);
    if (id) return route.fulfill({ json: { ...item, description: "Descripción", sizesDescription: null, coloursDescription: null, featuresDescription: null, images: [{ fileId: item.primaryImageFileId, isPrimary: true, sortOrder: 0 }] } });
    const search = url.searchParams.get("search")?.toLowerCase() ?? "", category = url.searchParams.get("category");
    return route.fulfill({ json: { items: products.filter(product => product.name.toLowerCase().includes(search) && (!category || product.category === category)) } });
  });
  await page.goto("http://127.0.0.1:4178/merchandising");
  const selector = page.getByRole("combobox", { name: "Categoría" });
  await selector.click(); await page.getByRole("option", { name: "Ropa" }).click();
  await page.getByRole("searchbox", { name: "Buscar por nombre" }).fill("Camiseta");
  const card = page.getByRole("link", { name: "Ver producto: Camiseta 8" });
  await card.waitFor(); await card.scrollIntoViewIfNeeded(); await card.focus();
  const position = await page.evaluate(() => scrollY);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Camiseta 8" })).toBeVisible();
  await expect(page).toHaveURL(/\/merchandising\/8$/u);
  await page.keyboard.press("Escape");
  await expect(card).toBeFocused(); expect(await page.evaluate(() => scrollY)).toBe(position);
  await expect(page.getByRole("searchbox", { name: "Buscar por nombre" })).toHaveValue("Camiseta");
  await expect(selector).toHaveText("Ropa");
  await page.goForward(); await expect(page.getByRole("dialog", { name: "Camiseta 8" })).toBeVisible();
  await page.reload(); await expect(page.getByRole("dialog", { name: "Camiseta 8" })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("link", { name: /comprar|reservar/i })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("mantiene la posición de las tarjetas durante el primer filtrado", async ({ page }) => {
  const products = Array.from({ length: 12 }, (_, index) => ({ id: String(index + 1), name: `Camiseta ${index + 1}`, category: "clothing", priceEur: "29.90", primaryImageFileId: String(index + 100) }));
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.route("**/api/v1/images/**", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" />' }));
  await page.route("**/api/v1/merchandise**", async route => {
    if (new URL(route.request().url()).searchParams.has("category")) await new Promise(resolve => setTimeout(resolve, 700));
    await route.fulfill({ json: { items: products } });
  });
  await page.goto("http://127.0.0.1:4178/merchandising");
  const card = page.getByRole("link", { name: "Ver producto: Camiseta 1", exact: true });
  await card.waitFor();
  await page.getByRole("button", { name: "Ropa" }).scrollIntoViewIfNeeded();
  const before = await card.boundingBox();
  const scrollBefore = await page.evaluate(() => scrollY);
  await page.getByRole("button", { name: "Ropa" }).click();
  await expect(page.getByRole("status")).toHaveText("Actualizando productos…");
  expect((await card.boundingBox()).y).toBe(before.y);
  expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
});
