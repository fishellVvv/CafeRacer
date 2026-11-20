import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:4178" });

for (const [width, scale, image] of [[390, 2, "hero-1600.webp"], [767, 1, "hero-1600.webp"], [768, 1, "hero-1600.webp"], [1024, 1, "hero-1600.webp"],
  [1440, 2, "hero-3840.webp"], [1800, 1, "hero-2560.webp"]]) {
  test(`hero a ${width}px con densidad ${scale}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale });
    const page = await context.newPage();
    const requests = [];
    page.on("request", request => {
      if (new URL(request.url()).pathname.startsWith("/images/home/hero-")) requests.push(new URL(request.url()).pathname);
    });
    await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Ride. Coffee. Repeat." });
    await expect(hero.getByText(/Descubre establecimientos, rutas y actividades/)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(hero.getByRole("link", { name: "Explorar rutas" })).toHaveAttribute("href", "/rutas");
    await expect(hero.getByRole("link", { name: "Nuestros eventos" })).toHaveAttribute("href", "/agenda");
    const photo = hero.locator("picture img");
    await expect.poll(() => photo.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
    expect(new URL(await photo.evaluate(element => element.currentSrc)).pathname).toBe(`/images/home/${image}`);
    await expect(photo).toHaveCSS("object-fit", "cover");
    expect(requests).toEqual([`/images/home/${image}`]);
    if (width >= 768) {
      await expect(hero.getByText("Buenas motos · Mejores historias")).toBeVisible();
    } else {
      await expect(hero.getByText("Buenas motos · Mejores historias")).toBeHidden();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const explore = page.getByRole("region", { name: "Explora CafeRacer" });
    const cards = explore.getByRole("article");
    await expect(cards).toHaveCount(3);
    for (const [index, name, href] of [[0, "Explorar establecimientos", "/establecimientos"], [1, "Explorar rutas", "/rutas"], [2, "Ver agenda", "/agenda"]]) {
      const link = cards.nth(index).getByRole("link", { name });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
      const box = await cards.nth(index).boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    const cardLink = cards.first().getByRole("link");
    await cardLink.focus();
    await expect(cardLink).toHaveCSS("outline-style", "solid");
    await context.close();
  });
}

test("carga fotografías y máscaras decorativas de las tarjetas", async ({ page }) => {
  const summaries = ["event", "ride", "event"].map((type, index) => ({ type, id: String(index + 1), title: `Actividad ${index + 1}`,
    establishmentId: "7", establishmentName: "Local", startsAt: `2099-06-0${index + 1}T10:00:00.000Z`, expectedEndAt: "2099-06-04T12:00:00.000Z", cancelled: false }));
  const route = { id: "8", name: "Ruta", shortDescription: null, fullDescription: null, geographicArea: null,
    approximateDistanceKm: null, estimatedDurationMinutes: null, difficulty: "easy", routeType: "linear", offroadPercentage: null,
    hasGpx: false, points: [{ id: "21", sortOrder: 1, role: "departure", name: null, latitude: 40, longitude: -3, establishmentId: null },
      { id: "22", sortOrder: 2, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null }] };
  await page.route("**/api/v1/activities?type=all", request => request.fulfill({ json: { items: summaries } }));
  await page.route("**/api/v1/events/*", request => {
    const item = summaries.find(value => value.id === request.request().url().split("/").pop());
    return request.fulfill({ json: { ...item, description: "Descripción", accessMode: "informational", capacity: null,
      creditCost: null, registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null } });
  });
  await page.route("**/api/v1/organized-rides/2", request => request.fulfill({ json: { ...summaries[1], description: null,
    meetingPoint: "Puerta", participationConditions: null, capacity: 4, creditCost: 0, availablePlaces: 4,
    registrationStartsAt: "2099-01-01T00:00:00.000Z", registrationEndsAt: "2099-05-31T00:00:00.000Z", route } }));
  await page.route(/\/api\/v1\/(?:events|organized-rides)\/[123]\/images$/u, request => {
    const id = request.request().url().split("/").at(-2);
    const items = id === "1" ? [{ fileId: "51", isPrimary: false, sortOrder: 1 }, { fileId: "52", isPrimary: true, sortOrder: 2 }]
      : id === "2" ? [] : [{ fileId: "53", isPrimary: true, sortOrder: 1 }];
    return request.fulfill({ json: { items } });
  });
  await page.route("**/api/v1/images/52/content?*", request => request.fulfill({ path: "public/images/home/explore-establishments.webp", contentType: "image/webp" }));
  await page.route("**/api/v1/images/53/content?*", request => request.abort());
  const assets = new Map();
  page.on("response", response => {
    const path = new URL(response.url()).pathname;
    if (path.startsWith("/images/home/explore-") || path.startsWith("/images/icons/")) assets.set(path, response.status());
  });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.goto("/");
  const cards = page.getByRole("region", { name: "Explora CafeRacer" }).getByRole("article");
  for (const [index, image, icon] of [[0, "establishments", "coffee"], [1, "routes", "route"], [2, "agenda", "calendar"]]) {
    await expect(cards.nth(index)).toHaveCSS("background-image", new RegExp(`explore-${image}\\.webp`));
    await expect(cards.nth(index).locator('[aria-hidden="true"]').first()).toHaveCSS("mask-image", new RegExp(`${icon}\\.svg`));
  }
  for (const name of ["map-pin", "map", "tag", "moto-front"]) {
    await expect.poll(() => assets.get(`/images/icons/${name}.svg`)).toBe(200);
  }
  expect([...assets.values()].every(status => status === 200)).toBe(true);
  const activities = page.getByRole("region", { name: "Nos vemos en la carretera" });
  const placeholders = activities.locator('[class*="activityThumbnail"]');
  await expect(placeholders).toHaveCount(3);
  for (const placeholder of await placeholders.all()) {
    await expect(placeholder).toHaveCSS("background-color", "rgb(23, 29, 35)");
    await expect(placeholder).toHaveCSS("background-image", "none");
  }
  const photo = activities.getByRole("img", { name: "Imagen principal de Actividad 1" });
  await expect.poll(() => photo.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
  await expect(photo).toHaveAttribute("src", /\/images\/52\/content\?resourceType=event&resourceId=1$/u);
  await expect(photo).toHaveCSS("object-fit", "cover");
  await expect(activities.getByText("Sin imagen")).toHaveCount(2);
  const imageBox = await photo.boundingBox(), thumbnailBox = await placeholders.first().boundingBox();
  expect(imageBox).toMatchObject(thumbnailBox);
  const first = activities.getByRole("link", { name: /Actividad 1/u });
  await first.focus();
  await expect(first).toHaveCSS("outline-style", "solid");
  await expect(first).toHaveAttribute("href", "/agenda/eventos/1");
  await first.press("Enter");
  await expect(page).toHaveURL(/\/agenda\/eventos\/1$/u);
});

test("adapta las tarjetas de actividades al espacio disponible", async ({ browser }) => {
  for (const width of [390, 768, 1024, 1440]) {
    for (const count of [1, 2, 3]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      const items = Array.from({ length: count }, (_, i) => ({ type: "event", id: String(i + 1), title: `Evento ${i + 1}`,
        establishmentId: "7", establishmentName: "Local", startsAt: `2099-06-0${i + 1}T10:00:00.000Z`, expectedEndAt: "2099-06-04T12:00:00.000Z", cancelled: false }));
      await page.route("**/api/v1/auth/session", request => request.fulfill({ json: { authenticated: false, user: null } }));
      await page.route("**/api/v1/activities?type=all", request => request.fulfill({ json: { items } }));
      await page.route(/\/api\/v1\/events\/\d+$/u, request => {
        const item = items.find(value => value.id === request.request().url().split("/").pop());
        return request.fulfill({ json: { ...item, description: "Descripción", accessMode: "informational", capacity: null,
          creditCost: null, registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null } });
      });
      await page.route(/\/api\/v1\/events\/\d+\/images$/u, request => request.fulfill({ json: { items: [] } }));
      await page.goto("/");
      const area = page.getByRole("region", { name: "Nos vemos en la carretera" });
      const cards = area.getByRole("article");
      await expect(cards).toHaveCount(count);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      for (const card of await cards.all()) {
        const box = await card.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.width).toBeLessThanOrEqual(512);
        expect(box.width).toBeGreaterThanOrEqual(Math.min(384, width - 2 * 16));
      }
      await context.close();
    }
  }
});

test("el fondo sólido se mantiene si falla la fotografía", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.route("**/images/home/*.webp", route => route.abort());
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Ride. Coffee. Repeat." });
  await expect(hero).toHaveCSS("background-color", "rgb(23, 29, 35)");
  await expect(hero.locator("picture img")).toBeHidden();
  await expect(hero.getByRole("link", { name: "Explorar rutas" })).toBeVisible();
});

test("mantiene el tratamiento progresivo y los iconos de Home", async ({ page }) => {
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.goto("/");
  test.skip(!(await page.evaluate(() => CSS.supports("opacity", "progress(100vw, 37.5rem, 48rem)"))), "El navegador no admite progress()");
  for (const [width, heroDark, merchDark, gradient] of [[600, 0.75, 0.65, 0], [684, 0.375, 0.325, 0.5], [768, 0, 0, 1]]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [name, dark] of [["Ride. Coffee. Repeat.", heroDark], ["La ruta en la cabeza", merchDark]]) {
      const section = page.getByRole("region", { name });
      await section.scrollIntoViewIfNeeded();
      const img = section.locator("picture img");
      await expect.poll(() => img.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
      await expect(img).toHaveAttribute("alt", "");
      await expect(img).toHaveCSS("object-fit", "cover");
      expect(Number(await section.locator("picture").evaluate(el => getComputedStyle(el, "::after").opacity))).toBeCloseTo(dark, 3);
      expect(Number(await section.evaluate(el => getComputedStyle(el, "::before").opacity))).toBeCloseTo(gradient, 3);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  const parking = page.getByRole("region", { name: "Tu moto también tiene su sitio" });
  const action = parking.getByRole("link", { name: "Consultar aparcamiento" });
  await action.focus();
  await expect(action).toHaveCSS("outline-style", "solid");
  expect(await action.evaluate(el => getComputedStyle(el, "::before").maskImage)).toContain("moto-front.svg");
  expect(await action.evaluate(el => getComputedStyle(el, "::before").transform)).toBe("matrix(1.5, 0, 0, 1.5, 0, 0)");
  expect(await action.evaluate(el => getComputedStyle(el, "::after").maskImage)).toContain("arrow-right.svg");
});

test("mantiene el respaldo fotográfico sin progress", async ({ page }) => {
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.goto("/");
  const removed = await page.evaluate(() => {
    let count = 0;
    for (const sheet of document.styleSheets) {
      for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
        const rule = sheet.cssRules[i];
        if (rule instanceof CSSSupportsRule && rule.conditionText.includes("progress(")) {
          sheet.deleteRule(i);
          count++;
        }
      }
    }
    return count;
  });
  expect(removed).toBe(2);
  for (const [width, heroDark, merchDark, gradient] of [[390, 0.75, 0.65, 0], [600, 0.75, 0.65, 0], [684, 0.75, 0.65, 0], [767, 0.75, 0.65, 0], [768, 0, 0, 1], [1024, 0, 0, 1]]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [name, dark] of [["Ride. Coffee. Repeat.", heroDark], ["La ruta en la cabeza", merchDark]]) {
      const section = page.getByRole("region", { name });
      expect(Number(await section.locator("picture").evaluate(el => getComputedStyle(el, "::after").opacity))).toBeCloseTo(dark, 3);
      for (const pseudo of ["::before", "::after"]) {
        expect(Number(await section.evaluate((el, value) => getComputedStyle(el, value).opacity, pseudo))).toBeCloseTo(gradient, 3);
      }
    }
  }
});

test("comparte estados de acción y respeta movimiento reducido", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.route("**/api/v1/routes", route => route.fulfill({ json: { items: [] } }));
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Ride. Coffee. Repeat." });
  const primary = hero.getByRole("link", { name: "Explorar rutas" });
  const secondary = hero.getByRole("link", { name: "Nuestros eventos" });
  await expect(page.getByRole("link", { name: "Explorar establecimientos" })).toHaveCSS("transition-duration", "0s");
  await primary.hover();
  await expect(primary).toHaveCSS("color", "rgb(243, 232, 213)");
  await expect(primary).toHaveCSS("background-color", "rgb(138, 70, 55)");
  await expect(primary).toHaveCSS("transition-duration", "0s");
  await secondary.hover();
  await expect(secondary).toHaveCSS("color", "rgb(243, 232, 213)");
  await expect(secondary).toHaveCSS("background-color", "rgb(48, 71, 93)");
  await primary.focus();
  await expect(primary).toHaveCSS("outline-style", "solid");
  await primary.click();
  await expect(page).toHaveURL(/\/rutas$/u);
  await page.goto("/iniciar-sesion");
  const submit = page.getByRole("form", { name: "Inicio de sesión" }).getByRole("button", { name: "Iniciar sesión" });
  await submit.hover();
  await expect(submit).toHaveCSS("color", "rgb(243, 232, 213)");
  await expect(submit).toHaveCSS("background-color", "rgb(138, 70, 55)");
});

test("mantiene el estado de cuenta al abrir el menú con teclado", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: true,
    user: { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null } } }));
  await page.goto("/");
  const account = page.getByRole("button", { name: "Opciones de cuenta de Eva" });
  await account.focus();
  await expect(account).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(account).toHaveAttribute("aria-expanded", "true");
  await expect(account).toHaveCSS("color", "rgb(218, 148, 119)");
  await expect(account).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(account.locator("span").last()).toHaveCSS("background-color", "rgb(138, 70, 55)");
  await expect(account.locator("span").last()).toHaveCSS("color", "rgb(243, 232, 213)");
  await expect(account).toHaveCSS("transition-duration", "0s");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Mi cuenta", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(account).toHaveAttribute("aria-expanded", "false");
  await expect(account).toBeFocused();
});

test("aplica la transición y conserva el estado abierto al retirar el puntero", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: true,
    user: { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null } } }));
  await page.goto("/");
  const primary = page.getByRole("region", { name: "Ride. Coffee. Repeat." }).getByRole("link", { name: "Explorar rutas" });
  const account = page.getByRole("button", { name: "Opciones de cuenta de Eva" });
  await expect(primary).toHaveCSS("transition-duration", "0.2s, 0.2s, 0.2s");
  await account.hover();
  await expect(account).toHaveCSS("transition-duration", "0.2s");
  await account.click();
  await page.mouse.move(0, 500);
  await expect(account).toHaveAttribute("aria-expanded", "true");
  await expect(account).toHaveCSS("color", "rgb(218, 148, 119)");
  await expect(account.locator("span").last()).toHaveCSS("background-color", "rgb(138, 70, 55)");
  await page.mouse.click(0, 500);
  await expect(account).toHaveAttribute("aria-expanded", "false");
});
