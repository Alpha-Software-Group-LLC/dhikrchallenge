// The signed-in Preferences sheet is 846 px tall. On a phone screen shorter than
// that (an iPhone SE, or Safari's visible height on an iPhone 15) its title and
// intro must still be reachable, and so must Save preferences.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, openPage, fakeSessionScript, fakeSupabaseRoutes, FAKE_SUPABASE } = require("./helpers");

async function openPreferences(viewport) {
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE });
  let t;
  try {
    t = await openPage({ origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes, contextOptions: { viewport } });
    await t.page.addInitScript(fakeSessionScript());
    await t.page.goto(origin + "/");
    await t.page.getByText("Welcome back, Amina").waitFor({ timeout: 15000 });
    await t.page.getByRole("button", { name: "Open menu" }).click();
    await t.page.locator(".menu-link", { hasText: "Preferences" }).click();
    await t.page.locator(".settings-panel h2").waitFor();
  } catch (error) {
    if (t) await t.browser.close();
    server.close();
    throw error;
  }
  const onScreen = (selector) => t.page.locator(selector).evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });
  return { server, t, onScreen };
}

test("Preferences sheet taller than the screen scrolls, so its title and Save are both reachable", async () => {
  const { server, t, onScreen } = await openPreferences({ width: 375, height: 667 });
  try {
    const { page } = t;
    const panel = await page.locator(".settings-panel").boundingBox();
    assert.ok(panel.height > 667, "the sheet is taller than the screen at this size");
    await page.mouse.move(187, 333);
    for (let i = 0; i < 6 && !(await onScreen(".settings-panel h2")); i++) { await page.mouse.wheel(0, -400); await page.waitForTimeout(120); }
    assert.equal(await onScreen(".settings-panel h2"), true, "the Preferences title can be reached");
    assert.equal(await onScreen(".settings-panel .eyebrow"), true, "the sheet's top line can be reached");
    const save = ".settings-panel .primary-button";
    for (let i = 0; i < 6 && !(await onScreen(save)); i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(120); }
    assert.equal(await onScreen(save), true, "Save preferences can be reached");
    await page.locator(save).click();
    await page.locator(".settings-overlay").waitFor({ state: "detached", timeout: 5000 });
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close();
    server.close();
  }
});

test("Preferences sheet that fits still sits at the bottom of the screen", async () => {
  const { server, t } = await openPreferences({ width: 393, height: 852 });
  try {
    const { page } = t;
    const box = await page.locator(".settings-panel").boundingBox();
    assert.ok(box.height < 852, "the sheet fits at this size");
    assert.equal(Math.round(box.y + box.height), 852, "the sheet's bottom edge meets the bottom of the screen");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close();
    server.close();
  }
});
