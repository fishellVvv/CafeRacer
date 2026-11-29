import { test, expect, chromium } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:4178", deviceScaleFactor: 2 });

const anonymous = { authenticated: false, user: null };
const administrator = { authenticated: true, user: {
  id: "25", name: "Víctor", administrativeRole: "general_administrator", managedEstablishmentId: null,
} };

test("notifica el cierre de sesión sin mover la cabecera y respeta el movimiento reducido", async ({ page }) => {
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: administrator }));
  await page.route("**/api/v1/auth/csrf", route => route.fulfill({ json: { csrfToken: "x".repeat(43) } }));
  await page.route("**/api/v1/auth/logout", route => route.fulfill({ status: 204 }));

  for (const [width, height, reducedMotion] of [[1448, 900, "no-preference"], [320, 740, "reduce"]]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    const header = page.getByRole("banner");
    const main = page.getByRole("main");
    const mainBox = await main.boundingBox();
    const headerBox = await header.boundingBox();
    await header.getByRole("button", { name: "Opciones de cuenta de Víctor" }).click();
    await header.getByRole("button", { name: "Cerrar sesión" }).click();

    const status = page.getByRole("status").filter({ hasText: "Sesión cerrada." });
    const close = page.getByRole("button", { name: "Cerrar notificación" });
    const toast = close.locator("..");
    await expect(status).toBeVisible();
    await expect(close).not.toBeFocused();
    await expect(toast).toHaveCSS("position", "fixed");
    await expect(toast).toHaveCSS("inset-inline-end", "16px");
    await expect(toast).toHaveCSS("inset-block-end", "16px");
    const name = await toast.evaluate(element => getComputedStyle(element).animationName);
    expect(name === "none").toBe(reducedMotion === "reduce");
    const bounds = await toast.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(16);
    expect(bounds.x + bounds.width).toBeLessThan(width);
    expect(await header.boundingBox()).toEqual(headerBox);
    const after = await main.boundingBox();
    expect(after).toMatchObject({ x: mainBox.x, y: mainBox.y, width: mainBox.width });

    if (reducedMotion === "reduce") await close.click();
    await expect(status).toBeHidden({ timeout: 5500 });
    await expect(header.getByRole("link", { name: "Iniciar sesión" })).toBeVisible();
    expect(await header.boundingBox()).toEqual(headerBox);
  }
});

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
  await expect(header.locator('a[href="/registro"]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  const logo = home.locator('img[src*="logo-hz"]');
  await expect.poll(() => logo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  expect(await logo.evaluate(img => img.currentSrc)).toMatch(/caferacer-logo-hz-2x\.png$/u);
  expect((await header.boundingBox()).height).toBe(80);
  const logoBox = await logo.boundingBox();
  expect(logoBox.height).toBe(64);
  expect(logoBox.width / logoBox.height).toBeCloseTo(271 / 64, 1);
  const navBox = await navigation.boundingBox();
  const headerBox = await header.boundingBox();
  expect(navBox.x + navBox.width / 2).toBeCloseTo(headerBox.x + headerBox.width / 2, 0);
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
  await expect(footer.getByRole("button", { name: "Contacto" })).toBeVisible();
  await expect(footer.getByRole("button", { name: "Privacidad" })).toBeVisible();
  await login.click();
  await expect(page.getByRole("dialog", { name: "Iniciar sesión" }).getByRole("link", { name: "Regístrate" })).toHaveAttribute("href", "/registro");

  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/");
  const menu = header.getByRole("button", { name: "Menú principal" });
  await expect(login).toBeVisible();
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(login).toBeVisible();
  await expect(header.locator("#menu-principal").getByRole("link", { name: "Iniciar sesión" })).toHaveCount(0);
  await expect(header.locator('a[href="/registro"]')).toHaveCount(0);
  const establishments = page.getByRole("link", { name: "Explorar establecimientos", exact: true });
  await establishments.evaluate(link => link.scrollIntoView({ block: "end" }));
  await establishments.click();
  await expect(page).toHaveURL(/\/establecimientos$/u);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await login.click();
  await expect(page).toHaveURL(/\/establecimientos$/u);
  await page.getByRole("dialog", { name: "Iniciar sesión" }).getByRole("link", { name: "Regístrate" }).click();
  await expect(page.getByRole("dialog", { name: "Crear una cuenta" })).toBeVisible();
  await expect(page).toHaveURL(/\/establecimientos$/u);
});

test("superpone la navegación móvil bajo la cabecera persistente y conserva el teclado", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: administrator }));
  await page.route("**/api/v1/routes", route => route.fulfill({ json: { items: [] } }));
  await page.route("**/api/v1/credits/me", route => route.fulfill({ json: { balance: 0 } }));
  await page.route("**/api/v1/memberships/me", route => route.fulfill({ json: { membership: null, pendingRequest: null } }));
  await page.route("**/api/v1/me/reservations?*", route => route.fulfill({ json: { items: [], pagination: { hasNextPage: false } } }));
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
  expect(await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth === root.getBoundingClientRect().width;
  })).toBe(true);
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
  const optionAppearance = element => {
    const { backgroundColor, color, fontFamily, fontSize, fontWeight, lineHeight, padding, outline, outlineOffset,
      textDecorationLine, textUnderlineOffset } = getComputedStyle(element);
    return { backgroundColor, color, fontFamily, fontSize, fontWeight, lineHeight, padding, outline, outlineOffset,
      textDecorationLine, textUnderlineOffset, height: element.getBoundingClientRect().height };
  };
  const firstNavigationLink = navigation.getByRole("link", { name: "Establecimientos" });
  const normalOption = await firstNavigationLink.evaluate(optionAppearance);
  await firstNavigationLink.hover();
  const hoveredOption = await firstNavigationLink.evaluate(optionAppearance);
  expect(hoveredOption).toMatchObject({ backgroundColor: normalOption.backgroundColor, textDecorationLine: "underline" });
  expect(hoveredOption.color).not.toBe(normalOption.color);
  await page.mouse.move(1, 1);
  expect(await header.boundingBox()).toEqual(headerBox);
  expect(await main.boundingBox()).toEqual(mainBox);
  await page.keyboard.press("Tab");
  await expect(firstNavigationLink).toBeFocused();
  const focusedOption = await firstNavigationLink.evaluate(optionAppearance);
  expect(focusedOption.outline).not.toContain("none");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(navigation).toBeHidden();
  expect(await main.boundingBox()).toEqual(mainBox);

  await menu.click();
  await expect(menu).toBeInViewport({ ratio: 1 });
  await expect(account).toBeInViewport({ ratio: 1 });
  await account.click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(account).toHaveAttribute("aria-expanded", "true");
  const accountPanel = header.locator("#opciones-cuenta");
  expect(await accountPanel.evaluate(panelAppearance)).toEqual(navigationAppearance);
  const accountLink = accountPanel.getByRole("link", { name: "Mi cuenta" });
  const logout = accountPanel.getByRole("button", { name: "Cerrar sesión" });
  for (const option of [...await accountPanel.getByRole("link").all(), logout]) {
    expect(await option.evaluate(optionAppearance)).toEqual(normalOption);
  }
  await page.keyboard.press("Tab");
  await expect(accountLink).toBeFocused();
  expect(await accountLink.evaluate(optionAppearance)).toEqual(focusedOption);
  await expect(header.getByRole("link", { name: "Gestionar establecimiento" })).toHaveAttribute("href", "/gestion");
  await expect(header.getByRole("link", { name: "Administración general" })).toHaveAttribute("href", "/admin");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(logout).toBeFocused();
  expect(await logout.evaluate(optionAppearance)).toEqual(focusedOption);
  await account.focus();
  for (const option of [accountLink, logout]) {
    await option.hover();
    expect(await option.evaluate(optionAppearance)).toEqual(hoveredOption);
  }
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();
  await expect(header.getByRole("button", { name: "Cerrar sesión" })).toBeHidden();

  await menu.click();
  await navigation.getByRole("link", { name: "Rutas" }).press("Enter");
  await expect(page).toHaveURL(/\/rutas$/u);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("main")).toBeFocused();
  await menu.click();
  const currentRoute = navigation.getByRole("link", { name: "Rutas" });
  await expect(currentRoute).toHaveAttribute("aria-current", "page");
  expect(await currentRoute.evaluate(optionAppearance)).toEqual(hoveredOption);
  await page.setViewportSize({ width: 320, height: 260 });
  const parking = navigation.getByRole("link", { name: "Aparcamiento" });
  await parking.focus();
  await expect(parking).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth === root.getBoundingClientRect().width;
  })).toBe(true);

  await page.setViewportSize({ width: 320, height: 740 });
  await account.click();
  await accountLink.click();
  await expect(page).toHaveURL(/\/cuenta$/u);
  await account.click();
  await expect(accountLink).toHaveAttribute("aria-current", "page");
  expect(await accountLink.evaluate(optionAppearance)).toEqual(hoveredOption);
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

test("ajusta el ancho del acceso en escritorio y mantiene la geometría móvil en ambos estados", async ({ page }) => {
  const { name } = administrator.user;
  let session = anonymous;
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: session }));

  const header = page.getByRole("banner");
  const menu = header.getByRole("button", { name: "Menú principal", includeHidden: true });
  const login = header.getByRole("link", { name: "Iniciar sesión" });
  const account = header.getByRole("button", { name: `Opciones de cuenta de ${name}` });
  const mark = control => control.locator('[aria-hidden="true"]');
  const appearance = control => control.evaluate(element => {
    const { padding, border, borderRadius, backgroundColor, alignItems, justifyContent } = getComputedStyle(element);
    return { padding, border, borderRadius, backgroundColor, alignItems, justifyContent };
  });
  const hasHorizontalOverflow = () => page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth > root.getBoundingClientRect().width;
  });
  const expectDesktopSpacing = async (box, markBox, label) => {
    const text = await label.boundingBox();
    expect(markBox).toMatchObject({ width: 24, height: 24 });
    expect(markBox.x - box.x).toBe(8);
    expect(markBox.y - box.y).toBe(8);
    expect(box.y + box.height - (markBox.y + markBox.height)).toBe(8);
    expect(text.x - (markBox.x + markBox.width)).toBe(8);
    expect(box.x + box.width - (text.x + text.width)).toBeCloseTo(10, 1);
  };

  for (const [width, height, desktop] of [[1448, 900, true], [1088, 800, true], [320, 740, false]]) {
    session = anonymous;
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(login).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const loginBox = await login.boundingBox();
    const markBox = await mark(login).boundingBox();
    const headerBox = await header.boundingBox();
    const menuBox = await menu.boundingBox();
    const loginAppearance = await appearance(login);
    expect(headerBox.height).toBe(80);
    expect(loginBox.height).toBe(desktop ? 40 : 48);
    expect(markBox).toMatchObject({ width: 24, height: 24 });
    expect(markBox.y + markBox.height / 2).toBe(loginBox.y + loginBox.height / 2);
    await expect(mark(login).locator("svg")).toBeVisible();
    if (desktop) {
      const loginLabel = login.getByText("Iniciar sesión");
      await expect(loginLabel).toBeVisible();
      await expectDesktopSpacing(loginBox, markBox, loginLabel);
      expect(await loginLabel.evaluate(element => element.scrollWidth === element.clientWidth)).toBe(true);
    } else {
      expect(loginBox.width).toBe(48);
      expect(markBox.x + markBox.width / 2).toBe(loginBox.x + loginBox.width / 2);
      await expect(login.getByText("Iniciar sesión")).toBeHidden();
    }

    session = administrator;
    await page.reload();
    await expect(account).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const accountBox = await account.boundingBox();
    const avatarBox = await mark(account).boundingBox();
    expect(await appearance(account)).toEqual(loginAppearance);
    expect(await header.boundingBox()).toEqual(headerBox);
    expect(await menu.boundingBox()).toEqual(menuBox);
    await expect(mark(account)).toHaveText("V");
    if (desktop) {
      const accountName = account.getByText(name, { exact: true });
      await expect(accountName).toBeVisible();
      expect(accountBox.height).toBe(40);
      expect(accountBox.width).toBeLessThan(loginBox.width);
      expect(accountBox.x + accountBox.width).toBe(loginBox.x + loginBox.width);
      await expectDesktopSpacing(accountBox, avatarBox, accountName);

      const longName = "Víctor " + "García".repeat(15);
      session = { ...administrator, user: { ...administrator.user, name: longName } };
      await page.reload();
      const longAccount = header.getByRole("button", { name: `Opciones de cuenta de ${longName}` });
      const longLabel = longAccount.getByText(longName, { exact: true });
      await expect(longLabel).toBeVisible();
      const longBox = await longAccount.boundingBox();
      expect(longBox.width).toBeGreaterThan(loginBox.width);
      expect(longBox.width).toBeLessThanOrEqual(224);
      expect(longBox.height).toBe(40);
      expect(await longLabel.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
      await expect(longLabel).toHaveCSS("text-overflow", "ellipsis");
      expect(await header.boundingBox()).toEqual(headerBox);
    } else {
      expect(accountBox).toEqual(loginBox);
      expect(avatarBox).toEqual(markBox);
      await expect(account.getByText(name, { exact: true })).toBeHidden();
    }
    await expect(header.locator('a[href="/registro"]')).toHaveCount(0);
    expect(await hasHorizontalOverflow()).toBe(false);
  }
});

test("abre el aviso de privacidad como diálogo y conserva la navegación del pie", async ({ page, context }) => {
  await page.setViewportSize({ width: 1448, height: 900 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: anonymous }));
  await page.route("**/api/v1/routes", route => route.fulfill({ json: { items: [] } }));
  await page.goto("/");

  const initialUrl = page.url();
  const footer = page.getByRole("contentinfo");
  const trigger = footer.getByRole("button", { name: "Privacidad" });
  const dialog = page.getByRole("dialog", { name: "Privacidad" });
  const close = dialog.getByRole("button", { name: "Cerrar" });
  await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  await expect(dialog).toBeHidden();

  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();
  expect(await dialog.evaluate(element => element.matches(":modal"))).toBe(true);
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Privacidad");
  await expect(dialog.getByRole("heading", { level: 3 })).toHaveText([
    "Datos y finalidad", "Sesión y protección", "Derechos y contacto",
  ]);
  await expect(dialog.getByText(/Trabajo Fin de Grado/u)).toBeVisible();
  await expect(dialog.getByText(/canal del proyecto/u)).toBeVisible();

  await page.locator("#contenido").evaluate(main => main.focus());
  await expect(close).toBeFocused();
  expect(await dialog.evaluate(element => document.elementFromPoint(8, 8) === element)).toBe(true);
  await page.mouse.click(8, 8);
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(initialUrl);
  expect(context.pages()).toHaveLength(1);

  await close.click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(initialUrl);
  await footer.getByRole("link", { name: "Rutas" }).click();
  await expect(page).toHaveURL(/\/rutas$/u);
  await expect(trigger).toBeVisible();
});

test("permite desplazar el aviso en móvil y devuelve el foco al cerrar con Escape", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 380 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: anonymous }));
  await page.goto("/");

  const trigger = page.getByRole("button", { name: "Privacidad" });
  const dialog = page.getByRole("dialog", { name: "Privacidad" });
  const close = dialog.getByRole("button", { name: "Cerrar" });
  const content = dialog.getByRole("region", { name: "Contenido de Privacidad" });
  const lastHeading = content.getByRole("heading", { name: "Derechos y contacto" });

  await trigger.click();
  await expect(dialog).toBeInViewport({ ratio: 1 });
  const bounds = await dialog.boundingBox();
  const main = await page.getByRole("main", { includeHidden: true }).boundingBox();
  expect(bounds.x + bounds.width / 2).toBeCloseTo(main.x + main.width / 2, 0);
  await expect(close).toBeFocused();
  expect(await content.evaluate(element => element.scrollHeight)).toBeGreaterThan(await content.evaluate(element => element.clientHeight));
  await page.keyboard.press("Tab");
  await expect(content).toBeFocused();
  await page.keyboard.press("End");
  await expect(lastHeading).toBeInViewport();
  await expect(close).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  expect(await content.evaluate(element => element.scrollTop)).toBe(0);
  await page.keyboard.press("Escape");
});

test("abre y cierra Contacto y Privacidad de forma independiente", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 380 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: anonymous }));
  await context.route("https://github.com/fishellVvv", route => route.fulfill({ body: "Perfil de GitHub" }));
  await page.goto("/");

  const initialUrl = page.url();
  const footer = page.getByRole("contentinfo");
  const contactButton = footer.getByRole("button", { name: "Contacto" });
  const privacyButton = footer.getByRole("button", { name: "Privacidad" });
  const contact = page.getByRole("dialog", { name: "Contacto" });
  const privacy = page.getByRole("dialog", { name: "Privacidad" });
  const closeContact = contact.getByRole("button", { name: "Cerrar" });
  const contactContent = contact.getByRole("region", { name: "Contenido de Contacto" });

  await expect(contactButton).toHaveAttribute("aria-haspopup", "dialog");
  await contactButton.press("Enter");
  await expect(contact).toBeInViewport({ ratio: 1 });
  await expect(privacy).toBeHidden();
  await expect(closeContact).toBeFocused();
  await expect(contactContent.getByRole("heading", { level: 3 })).toHaveText([
    "Sobre CafeRacer", "Contacto del desarrollador",
  ]);
  await expect(contactContent.getByText(/demostración académica/u)).toBeVisible();
  await expect(contactContent.getByText(/Víctor García Vigil/u)).toBeVisible();
  await expect(contactContent.getByText(/destinados a consultas sobre el proyecto/u)).toBeVisible();
  const email = contactContent.getByRole("link", { name: "victorvigilvela@gmail.com" });
  const github = contactContent.getByRole("link", { name: /github\.com\/fishellVvv/u });
  await expect(email).toHaveAttribute("href", "mailto:victorvigilvela@gmail.com");
  await expect(github).toHaveAttribute("href", "https://github.com/fishellVvv");
  await expect(github).toHaveAttribute("target", "_blank");
  await expect(github).toHaveAttribute("rel", "noopener noreferrer");
  await page.keyboard.press("Tab");
  await expect(contactContent).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(email).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(github).toBeFocused();
  const [githubTab] = await Promise.all([page.waitForEvent("popup"), page.keyboard.press("Enter")]);
  await expect(githubTab).toHaveURL("https://github.com/fishellVvv");
  expect(await githubTab.evaluate(() => window.opener === null)).toBe(true);
  await githubTab.close();
  await expect(page).toHaveURL(initialUrl);
  await page.keyboard.press("Escape");
  await expect(contact).toBeHidden();
  await expect(contactButton).toBeFocused();

  await privacyButton.click();
  await expect(privacy).toBeVisible();
  await expect(contact).toBeHidden();
  const closePrivacy = privacy.getByRole("button", { name: "Cerrar" });
  await expect(closePrivacy).toBeFocused();
  await closePrivacy.click();
  await expect(privacy).toBeHidden();
  await expect(privacyButton).toBeFocused();

  await contactButton.click();
  await expect(closeContact).toBeFocused();
  await closeContact.click();
  await expect(contact).toBeHidden();
  await expect(contactButton).toBeFocused();
  await expect(page).toHaveURL(initialUrl);
});

test("mantiene la anchura y el desplazamiento del fondo al abrir ambos diálogos", async () => {
  const browser = await chromium.launch({ channel: "chrome", ignoreDefaultArgs: ["--hide-scrollbars"] });
  try {
    const page = await browser.newPage({ baseURL: "http://127.0.0.1:4178", viewport: { width: 1448, height: 900 } });
    await page.route("**/api/v1/auth/session", route => route.fulfill({ json: anonymous }));
    await page.goto("/");
    await page.addStyleTag({ content: "html::-webkit-scrollbar { width: 16px; }" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => window.innerWidth - document.documentElement.clientWidth)).toBeGreaterThan(0);

    const measure = () => page.evaluate(() => {
      const main = document.querySelector("main").getBoundingClientRect();
      const nav = document.querySelector("footer nav").getBoundingClientRect();
      return { mainWidth: main.width, footerNavX: nav.x, footerNavWidth: nav.width, scrollY: window.scrollY };
    });

    for (const name of ["Privacidad", "Contacto"]) {
      const trigger = page.getByRole("button", { name, exact: true });
      const dialog = page.getByRole("dialog", { name, exact: true });
      await trigger.scrollIntoViewIfNeeded();
      const before = await measure();
      expect(before.scrollY).toBeGreaterThan(0);
      await trigger.click();
      await expect(dialog.getByRole("button", { name: "Cerrar" })).toBeFocused();
      expect(await measure()).toEqual(before);

      await page.mouse.move(4, 4);
      await page.mouse.wheel(0, -500);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await measure()).toEqual(before);

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(await measure()).toEqual(before);
    }
  } finally {
    await browser.close();
  }
});
