import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:4178", deviceScaleFactor: 2 });

const anonymous = { authenticated: false, user: null };
const administrator = { authenticated: true, user: {
  id: "25", name: "Víctor", administrativeRole: "general_administrator", managedEstablishmentId: null,
} };

test("centra la navegación pública en escritorio y mantiene el registro accesible", async ({ page }) => {
  await page.setViewportSize({ width: 1448, height: 900 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: anonymous }));
  await page.route("**/api/v1/establishments", route => route.fulfill({ json: { items: [] } }));
  await page.goto("/");
  const header = page.getByRole("banner");
  const navigation = header.getByRole("navigation", { name: "Navegación principal" });
  const home = header.getByRole("link", { name: "CafeRacer · Inicio" });
  const login = header.getByRole("link", { name: "Iniciar sesión" });
  await expect(login).toBeVisible();
  await expect(navigation.getByRole("link")).toHaveText(["Establecimientos", "Rutas", "Agenda", "Merchandising", "Aparcamiento"]);
  await expect(header.getByRole("button", { name: "Menú principal" })).toBeHidden();
  await expect(header.getByRole("link", { name: "Crear cuenta" })).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const logo = home.locator('img[src*="logo-hz"]');
  await expect.poll(() => logo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  expect(await logo.evaluate(img => img.currentSrc)).toMatch(/caferacer-logo-hz-2x\.png$/u);
  expect((await header.boundingBox()).height).toBe(80);
  const logoBox = await logo.boundingBox();
  expect(logoBox.height).toBe(64);
  expect(logoBox.width / logoBox.height).toBeCloseTo(271 / 64, 1);
  const navBox = await navigation.boundingBox();
  expect(navBox.x + navBox.width / 2).toBeCloseTo(1448 / 2, 0);
  await expect(page.getByRole("navigation", { name: "Navegación del pie" }).getByRole("link")).toHaveText([
    "Establecimientos", "Rutas", "Agenda", "Merchandising", "Aparcamiento",
  ]);
  const footer = page.getByRole("contentinfo");
  for (const [name, href] of [["Instagram", "https://www.instagram.com/"], ["YouTube", "https://www.youtube.com/"], ["Facebook", "https://www.facebook.com/"]]) {
    const link = footer.getByRole("link", { name: new RegExp(name, "u") });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  await expect(footer.getByText("Contacto")).toBeVisible();
  await expect(footer.getByText("Privacidad")).toBeVisible();
  await login.click();
  await expect(page.getByRole("main").getByRole("link", { name: "Crear una cuenta" })).toHaveAttribute("href", "/registro");

  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/");
  const menu = header.getByRole("button", { name: "Menú principal" });
  await expect(login).toBeHidden();
  await menu.click();
  await expect(login).toBeVisible();
  const establishments = page.getByRole("link", { name: "Explorar establecimientos", exact: true });
  await establishments.evaluate(link => link.scrollIntoView({ block: "end" }));
  await establishments.click();
  await expect(page).toHaveURL(/\/establecimientos$/u);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await header.getByRole("link", { name: "Crear cuenta" }).click();
  await expect(page).toHaveURL(/\/registro$/u);
});

test("superpone la navegación móvil bajo la cabecera persistente y conserva el teclado", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: administrator }));
  await page.route("**/api/v1/routes", route => route.fulfill({ json: { items: [] } }));
  await page.goto("/");
  const header = page.getByRole("banner");
  const menu = header.getByRole("button", { name: "Menú principal" });
  const account = header.getByRole("button", { name: "Opciones de cuenta de Víctor" });
  const navigation = header.getByRole("navigation", { name: "Navegación principal" });
  await expect(account).toBeVisible();
  await expect(navigation).toBeHidden();
  const headerBrand = header.getByRole("link", { name: "CafeRacer · Inicio" });
  const footerBrand = page.getByRole("contentinfo").getByRole("link", { name: "CafeRacer · Inicio" });
  await expect(headerBrand.locator('img[src*="helmet"]')).toBeVisible();
  await expect(footerBrand.locator('img[src*="logo-hz"]')).toBeVisible();
  await expect(headerBrand).toHaveAccessibleName("CafeRacer · Inicio");
  await expect(footerBrand).toHaveAccessibleName("CafeRacer · Inicio");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(header.getByText("Víctor", { exact: true })).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const main = page.getByRole("main");
  const firstAction = main.getByRole("region", { name: "Ride. Coffee. Repeat." }).getByRole("link", { name: "Explorar rutas" });
  await firstAction.evaluate(link => window.scrollBy(0, link.getBoundingClientRect().top - 20));
  await account.focus();
  await page.keyboard.press("Tab");
  await expect(firstAction).toBeFocused();
  expect((await firstAction.boundingBox()).y).toBeGreaterThanOrEqual((await header.boundingBox()).height);

  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const headerBox = await header.boundingBox();
  expect(headerBox.y).toBe(0);
  const mainBox = await main.boundingBox();
  const iconOffset = () => menu.locator("svg").evaluate(svg => {
    const icon = svg.getBoundingClientRect();
    const button = svg.closest("button").getBoundingClientRect();
    return [icon.x + icon.width / 2 - button.x - button.width / 2,
      icon.y + icon.height / 2 - button.y - button.height / 2];
  });
  expect(await iconOffset()).toEqual([0, 0]);

  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  expect(await iconOffset()).toEqual([0, 0]);
  const menuBox = await menu.boundingBox();
  const panel = header.locator("#menu-principal");
  const panelBox = await panel.boundingBox();
  expect(panelBox.y).toBe(headerBox.height);
  expect(panelBox.x).toBeGreaterThan(0);
  expect(panelBox.x + panelBox.width).toBe(menuBox.x + menuBox.width);
  const panelAppearance = element => {
    const { backgroundColor, borderTop, borderTopLeftRadius, padding } = getComputedStyle(element);
    return { backgroundColor, borderTop, borderTopLeftRadius, padding };
  };
  const navigationAppearance = await panel.evaluate(panelAppearance);
  expect(await header.boundingBox()).toEqual(headerBox);
  expect(await main.boundingBox()).toEqual(mainBox);
  await page.keyboard.press("Tab");
  await expect(navigation.getByRole("link", { name: "Establecimientos" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(navigation).toBeHidden();
  expect(await main.boundingBox()).toEqual(mainBox);

  await menu.click();
  await account.click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(account).toHaveAttribute("aria-expanded", "true");
  expect(await header.locator("#opciones-cuenta").evaluate(panelAppearance)).toEqual(navigationAppearance);
  await page.keyboard.press("Tab");
  await expect(header.getByRole("link", { name: "Mi cuenta" })).toBeFocused();
  await expect(header.getByRole("link", { name: "Gestionar establecimiento" })).toHaveAttribute("href", "/gestion");
  await expect(header.getByRole("link", { name: "Administración general" })).toHaveAttribute("href", "/admin");
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();
  await expect(header.getByRole("button", { name: "Cerrar sesión" })).toBeHidden();

  await menu.click();
  await navigation.getByRole("link", { name: "Rutas" }).press("Enter");
  await expect(page).toHaveURL(/\/rutas$/u);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("main")).toBeFocused();
  await menu.click();
  await expect(navigation.getByRole("link", { name: "Rutas" })).toHaveAttribute("aria-current", "page");
  await page.setViewportSize({ width: 320, height: 260 });
  const parking = navigation.getByRole("link", { name: "Aparcamiento" });
  await parking.focus();
  await expect(parking).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("mantiene el desplegable de cuenta y el salto al contenido al desplazarse en escritorio", async ({ page }) => {
  await page.setViewportSize({ width: 1448, height: 800 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: administrator }));
  await page.goto("/");
  const header = page.getByRole("banner");
  const account = header.getByRole("button", { name: "Opciones de cuenta de Víctor" });
  await expect(account).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect((await header.boundingBox()).y).toBe(0);

  await account.click();
  await expect(header.getByRole("link", { name: "Mi cuenta" })).toBeInViewport();
  await page.evaluate(() => window.scrollBy(0, 120));
  expect((await header.boundingBox()).y).toBe(0);
  await expect(header.getByRole("link", { name: "Mi cuenta" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();

  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  await skip.focus();
  await expect(skip).toBeInViewport();
  await skip.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});
