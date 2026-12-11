import { expect, test, type Page } from "@playwright/test";

/** Fails the test on any console error or failed request for the site's own files. */
/** Waits until the map has loaded its icons, pins and handlers. */
const mapReady = (page: Page) => page.locator("#map[data-ready]").waitFor();

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith("http://localhost")) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

test("loads the map, its tiles and the category list without errors", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("./");
  await page.locator("#map[data-tiles]").waitFor();
  await expect(page.locator("#scroll .kind").first()).toBeAttached();
  expect(await page.locator("#scroll .kind").count()).toBeGreaterThan(30);
  expect(errors).toEqual([]);
});

test("search focuses a location, and marking it found updates the count", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("./");
  await mapReady(page);
  // Phones start with the panel slid off screen (still "visible" to Playwright), so check the class.
  const openPanel = async () => {
    if ((await page.locator("body").getAttribute("class"))?.includes("closed"))
      await page.locator(".ctl-filters").click();
  };
  await openPanel();
  await page.locator("#q").fill("marquise");
  await page.locator("#results [role=option]").first().click();

  const popup = page.locator(".maplibregl-popup:not(.tip) .maplibregl-popup-content");
  await expect(popup.locator("h3")).toContainText("Marquise Bernard");
  await expect(page).toHaveURL(/view=/);

  const found = popup.locator(".found-btn");
  await expect(found).toHaveText("Mark as found");
  await found.click();
  await expect(found).toHaveText("Found");
  await expect(found).toHaveAttribute("aria-pressed", "true");

  // On phones the panel closes when a result is picked; open it again to read the count.
  if ((await page.locator("body").getAttribute("class"))?.includes("closed"))
    await page.locator(".ctl-filters").click();
  await expect(page.locator(".kind", { hasText: "Los Santos Panic cards" }).locator(".count")).toHaveText(/^1 of /);
  // Search results say so too.
  await page.locator("#q").fill("marquise");
  await expect(page.locator("#results [role=option]").first()).toContainText(", found");
  expect(errors).toEqual([]);
});

test("search finds real-world places, districts and categories, and works from the keyboard", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("./");
  await mapReady(page);
  const openPanel = async () => {
    if ((await page.locator("body").getAttribute("class"))?.includes("closed"))
      await page.locator(".ctl-filters").click();
  };
  await openPanel();
  const q = page.locator("#q");

  await q.fill("ritz");
  await expect(page.locator("#results [role=option]", { hasText: "Vice Regal" })).toBeVisible();

  await q.fill("hiden pakages");
  await expect(page.locator(".result-note[role=status]")).toContainText("exactly");
  await expect(page.locator("#results [role=group][aria-label=Categories] [role=option]")).toContainText(
    "Hidden packages",
  );

  await q.fill("xyzzy");
  await expect(page.locator(".result-note[role=status]")).toContainText("No matches");

  // Picking a district shows only the locations inside it, until the chip is cleared.
  await q.fill("key lento");
  await expect(page.locator("#results [role=group][aria-label=Districts] [role=option]")).toContainText("Key Lento");
  await q.press("Enter");
  await expect(page).toHaveURL(/district=Key\+Lento/);
  await openPanel();
  const chip = page.locator(".chip-on", { hasText: "Only Key Lento" });
  await expect(chip).toHaveText(/^Only Key Lento, 0 of [1-9]\d* found/);
  await chip.click();
  await expect(page).not.toHaveURL(/district=/);

  await q.fill("waink");
  await page.locator("#results [role=group][aria-label=Categories] [role=option]").first().click();
  await expect(page).toHaveURL(/kinds=[a-z0-9_-]+(&|$)/);
  expect(errors).toEqual([]);
});

test("right-clicking the map offers a pre-filled missing-location report", async ({ page, isMobile }) => {
  test.skip(isMobile, "right-click is a desktop gesture; phones use long-press");
  await page.goto("./?view=3/505/480");
  await mapReady(page);
  await page.locator("#map").click({ button: "right", position: { x: 700, y: 400 } });
  const link = page.locator(".maplibregl-popup:not(.tip) .maplibregl-popup-content a.btn");
  await expect(link).toHaveText("Report a missing location");
  const url = new URL((await link.getAttribute("href"))!);
  expect(url.searchParams.get("template")).toBe("missing-location.yml");
  expect(url.searchParams.get("position")).toMatch(/^x [\d.]+, y [\d.]+$/);
});

test("embed mode starts with the panel closed and links to the full map", async ({ page }) => {
  await page.goto("./?embed=1");
  await expect(page.locator("body")).toHaveClass(/embed/);
  await expect(page.locator("body")).toHaveClass(/closed/);
  await expect(page.getByRole("link", { name: "Open full map" })).toBeVisible();
});

test("publishes the asset index and the wiki export", async ({ request }) => {
  const assets = (await (await request.get("./assets.json")).json()) as { data: Record<string, string> };
  expect(assets.data.locations).toBe("data/locations.json");
  const wiki = (await (await request.get("./wiki/index.json")).json()) as {
    maps: unknown[];
    articles: { path: string }[];
  };
  expect(wiki.maps.length).toBeGreaterThanOrEqual(31);
  expect((await request.get(`./wiki/${wiki.articles[0].path}`)).ok()).toBe(true);
});

test("a location link opens its popup even though it is requested before the map has loaded", async ({ page }) => {
  await page.goto("./?id=hidden-package-001");
  await expect(page.locator(".maplibregl-popup:not(.tip) .maplibregl-popup-content h3")).toContainText(
    "Marquise Bernard",
  );
});

test("each location has a static page for search engines, listed in the sitemap", async ({ page, request }) => {
  const sitemap = await (await request.get("./sitemap.xml")).text();
  expect(sitemap).toContain("/l/hidden-package-001/</loc>");
  expect(await (await request.get("./robots.txt")).text()).toContain("Sitemap: ");

  await page.goto("./l/hidden-package-001/");
  await expect(page).toHaveTitle(/Marquise Bernard, Key Lento/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/l\/hidden-package-001\/$/);
  await page.getByRole("link", { name: "Open on the map" }).click();
  await mapReady(page);
  await expect(page.locator(".maplibregl-popup:not(.tip) .maplibregl-popup-content h3")).toContainText(
    "Marquise Bernard",
  );
});

test("progress moves to another device through a progress link", async ({ browser, isMobile, baseURL }) => {
  test.skip(isMobile, "one device pair is enough");
  const phone = await browser.newContext({ baseURL, permissions: ["clipboard-read", "clipboard-write"] });
  const a = await phone.newPage();
  await a.goto("./?id=hidden-package-001");
  await a.locator(".found-btn").click();
  await expect(a.locator(".found-btn")).toHaveText("Found");
  await a.getByRole("button", { name: "Share progress" }).click();
  const link = await a.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\?progress
