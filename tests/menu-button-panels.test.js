// The signed-in menu button is fixed at the top right above everything else.
// While the tasbih counter, Preferences, the reflection panel or a dhikr's detail
// sheet is open it must step aside: on a phone it covered the right 44 px of the
// tasbih's recitation picker (a tap on the picker's arrow opened the menu) and
// the top right of the Preferences sheet. Each panel has its own way out.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, openPage, fakeSessionScript, fakeSupabaseRoutes, FAKE_SUPABASE } = require("./helpers");

async function signedIn(run) {
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE });
  const t = await openPage({ origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes, contextOptions: { viewport: { width: 375, height: 667 } } });
  try {
    // Recitation audio is not needed here: let play() fail at once so a finished tasbih moves straight on.
    await t.page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new Error("audio off in tests")); });
    await t.page.addInitScript(fakeSessionScript());
    const home = async () => { await t.page.goto(origin + "/"); await t.page.getByText("Welcome back, Amina").waitFor({ timeout: 15000 }); };
    await home();
    await run(t.page, home);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close();
    server.close();
  }
}

const menuButton = (page) => page.getByRole("button", { name: "Open menu" });
// The element a finger lands on at the menu button's usual spot.
const topAt = (page, box) => page.evaluate(({ x, y, width, height }) => {
  const el = document.elementFromPoint(x + width / 2, y + height / 2);
  return { isMenuButton: !!el.closest(".menu-toggle"), inPanel: !!el.closest(".settings-overlay") };
}, box);

test("the tasbih recitation picker and Preferences are not covered by the menu button", async () => {
  await signedIn(async (page, home) => {
    const spot = await menuButton(page).boundingBox();
    await page.getByRole("button", { name: /Begin Dhikr/ }).first().click();
    const picker = page.getByRole("combobox", { name: "Choose recitation language" });
    const box = await picker.boundingBox();
    const arrow = { x: box.x + box.width - 8, y: box.y + box.height / 2 };
    assert.equal(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).tagName, arrow), "SELECT", "the picker's arrow end is the picker");
    assert.equal(await menuButton(page).isVisible(), false, "no menu button over the tasbih");
    await page.mouse.click(arrow.x, arrow.y);
    assert.equal(await page.locator("#app-menu").count(), 0, "tapping the picker does not open the menu");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /BACK/ }).click();
    await menuButton(page).waitFor();

    await menuButton(page).click();
    await page.locator(".menu-link", { hasText: "Preferences" }).click();
    await page.locator(".settings-panel h2").waitFor();
    assert.equal(await menuButton(page).isVisible(), false, "no menu button over Preferences");
    assert.deepEqual(await topAt(page, spot), { isMenuButton: false, inPanel: true });
    await page.locator(".settings-panel .quiet-button", { hasText: "Cancel" }).click();
    await menuButton(page).waitFor();
    assert.equal(await menuButton(page).getAttribute("aria-expanded"), "false");
  });
});

test("the menu button steps aside for the reflection panel and the dhikr detail sheet, then returns", async () => {
  await signedIn(async (page) => {
    await page.getByRole("button", { name: /Begin Dhikr/ }).first().click();
    const circle = page.getByRole("button", { name: /^Count / });
    for (let i = 0; i < 120 && !(await page.locator(".reflection-panel").count()); i++) {
      if (await circle.count()) await circle.click({ timeout: 2000 }).catch(() => {});
      else await page.waitForTimeout(100);
    }
    await page.locator(".reflection-panel").waitFor({ timeout: 10000 });
    assert.equal(await menuButton(page).isVisible(), false, "no menu button over the reflection panel");
    await page.locator(".reflection-panel .quiet-button", { hasText: "Not now" }).click();
    await menuButton(page).waitFor();

    await page.locator("nav button").filter({ hasText: "Library" }).click();
    await page.getByText("SubhanAllah", { exact: true }).first().click();
    const close = page.getByRole("button", { name: /^(Close|Completed today)$/ });
    await close.waitFor();
    assert.equal(await menuButton(page).isVisible(), false, "no menu button over the detail sheet");
    await close.click();
    await menuButton(page).waitFor();
  });
});
