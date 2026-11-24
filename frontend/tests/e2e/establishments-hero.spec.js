import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:4178" });

const venues = [
  { id: "1", tradeName: "Local ficticio A", address: "Dirección A", latitude: 40.416775, longitude: -3.70379, description: null, services: [] },
  { id: "2", tradeName: "Local ficticio B", address: "Dirección B", latitude: 37.389, longitude: -5.984, description: null, services: [] },
];

async function mockCatalogue(page) {
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.route("**/api/v1/establishments", route => route.fulfill({ json: { items: venues } }));
  await page.route("**/api/v1/establishments/*/images", route => route.fulfill({ json: { items: [] } }));
}

const heroOf = page => page.getByRole("region", { name: "Nuestros establecimientos" });

test("Inicio y Establecimientos usan la misma composición y Merchandising comparte la fotografía", async ({ page }) => {
  await mockCatalogue(page);
  await page.route("**/api/v1/activities?type=all", route => route.fulfill({ json: { items: [] } }));

  const composition = hero => hero.evaluate(section => {
    const title = section.querySelector("h1");
    const introduction = title.nextElementSibling;
    const content = title.parentElement;
    const describe = (element, properties) => {
      const style = getComputedStyle(element);
      return { className: element.className, ...Object.fromEntries(properties.map(name => [name, style.getPropertyValue(name)])) };
    };
    const typography = ["font-family", "font-size", "font-weight", "line-height", "color", "text-shadow", "max-inline-size", "text-align"];
    return {
      section: describe(section, ["padding-block-start", "padding-block-end"]),
      content: describe(content, ["inline-size", "margin-inline-start", "margin-inline-end"]),
      title: describe(title, [...typography, "margin-block-end", "text-transform"]),
      introduction: describe(introduction, typography),
    };
  });

  for (const width of [320, 390, 684, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const home = page.getByRole("region", { name: "Ride. Coffee. Repeat." });
    const reference = await composition(home);
    const merchandising = page.getByRole("region", { name: "La ruta en la cabeza" });
    expect(await merchandising.locator("picture").getAttribute("class")).toBe(await home.locator("picture").getAttribute("class"));
    expect(await merchandising.getByRole("heading").getAttribute("class")).not.toBe(reference.title.className);

    await page.goto("/establecimientos");
    const hero = heroOf(page);
    await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Nuestros establecimientos");
    await page.evaluate(() => document.fonts.ready);
    expect(await composition(hero)).toEqual(reference);
    const titleFits = await hero.getByRole("heading").evaluate(heading => {
      const text = document.createRange();
      text.selectNodeContents(heading);
      const bounds = heading.getBoundingClientRect();
      return [...text.getClientRects()].every(line => line.left >= bounds.left && line.right <= bounds.right);
    });
    expect(titleFits).toBe(true);
  }
});

for (const [width, scale, pixels] of [[390, 2, 1600], [1800, 1, 2560], [1440, 2, 3840]]) {
  test(`el hero de Establecimientos selecciona ${pixels} px a ${width} px y densidad ${scale}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width, height: 900 }, deviceScaleFactor: scale });
    try {
      const page = await context.newPage();
      await mockCatalogue(page);
      const requests = [];
      page.on("request", request => {
        const path = new URL(request.url()).pathname;
        if (path.startsWith("/images/establishments/hero-")) requests.push(path);
      });
      await page.goto("/establecimientos");
      const hero = heroOf(page);
      const photo = hero.locator("picture img");
      const expectedAsset = `/images/establishments/hero-${pixels}.webp`;
      await expect.poll(() => photo.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
      expect(new URL(await photo.evaluate(element => element.currentSrc)).pathname).toBe(expectedAsset);
      expect(requests).toEqual([expectedAsset]);
      await expect(photo).toHaveCSS("object-fit", "cover");
      await expect(photo).toHaveAttribute("alt", "");
      await expect(hero.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(hero.getByText(/Conoce nuestros locales de Sevilla, Málaga y Granada/u)).toBeVisible();
      await expect(hero.getByRole("link")).toHaveCount(0);
      await expect(hero.getByRole("button")).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}

test("conserva el espacio del hero durante la carga y aplica los degradados compartidos", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await mockCatalogue(page);
  let releaseImage;
  const pendingImage = new Promise(resolve => { releaseImage = resolve; });
  await page.route("**/images/establishments/hero-*.webp", async route => {
    await pendingImage;
    await route.continue();
  });
  const hero = heroOf(page);
  try {
    await page.goto("/establecimientos", { waitUntil: "domcontentloaded" });
    await expect(hero.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(hero).toHaveCSS("background-color", "rgb(23, 29, 35)");
    const before = await hero.boundingBox();
    releaseImage();
    await expect.poll(() => hero.locator("img").evaluate(element => element.naturalWidth > 0)).toBe(true);
    expect(await hero.boundingBox()).toEqual(before);
  } finally {
    releaseImage();
  }

  const hasProgress = await page.evaluate(() => CSS.supports("opacity", "progress(100vw, 37.5rem, 48rem)"));
  for (const [width, progress] of [[320, 0], [600, 0], [684, hasProgress ? 0.5 : 0], [768, 1]]) {
    await page.setViewportSize({ width, height: 740 });
    expect(Number(await hero.locator("picture").evaluate(element => getComputedStyle(element, "::after").opacity)))
      .toBeCloseTo(0.75 * (1 - progress), 3);
    for (const pseudo of ["::before", "::after"]) {
      expect(Number(await hero.evaluate((element, name) => getComputedStyle(element, name).opacity, pseudo)))
        .toBeCloseTo(progress, 3);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("la búsqueda de proximidad funciona en una sección posterior al hero", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: venues[1].latitude, longitude: venues[1].longitude });
  await mockCatalogue(page);
  await page.goto("/establecimientos");
  const hero = heroOf(page);
  const proximity = page.getByRole("region", { name: "Encuentra el más cercano" });
  await expect(proximity).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const heroBox = await hero.boundingBox();
  expect((await proximity.boundingBox()).y).toBeGreaterThanOrEqual(heroBox.y + heroBox.height);
  await expect(hero.getByRole("button", { name: "Buscar cerca de mí" })).toHaveCount(0);
  await expect(proximity.getByRole("link")).toHaveCount(0);
  await proximity.getByRole("button", { name: "Buscar cerca de mí" }).click();
  await expect(proximity.getByRole("link", { name: `Ver establecimiento: ${venues[1].tradeName}` })).toHaveAttribute("href", "/establecimientos/2");
  await expect(page.getByRole("list", { name: "Establecimientos", exact: true }).getByRole("heading")).toHaveText(venues.map(venue => venue.tradeName));
});
