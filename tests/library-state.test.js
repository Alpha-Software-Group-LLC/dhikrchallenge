// The signed-in Library and Ask pages keep their place when the app around
// them updates (a dhikr opens, an item is saved). Both used to be defined
// inside App, so every App update mounted them again from scratch: the Library
// jumped back to Adhkar at the top, and Ask lost the question and its results.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, openPage, fakeSessionScript, fakeSupabaseRoutes, FAKE_SUPABASE } = require("./helpers");

async function signedIn() {
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE });
  const t = await openPage({ origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes, contextOptions: { viewport: { width: 375, height: 740 } } });
  await t.page.addInitScript(fakeSessionScript());
  await t.page.goto(origin + "/");
  await t.page.getByText("Welcome back, Amina").waitFor({ timeout: 15000 });
  return { ...t, server };
}

// The Library's own scroll container (the page body does not scroll).
const libraryScroll = (page) => page.evaluate(() => {
  const el = [...document.querySelectorAll("#root div")].find((d) => getComputedStyle(d).overflowY === "auto" && d.textContent.startsWith("Knowledge"));
  return el ? el.scrollTop : null;
});

test("opening a phrase from Library > Arabic keeps the Arabic section and the scroll position", async () => {
  const t = await signedIn();
  try {
    const { page } = t;
    const arabicIntro = page.getByText("Learn the Arabic already used in your daily practice", { exact: false });
    await page.locator("nav button").filter({ hasText: "Library" }).click();
    await page.getByRole("button", { name: "Arabic", exact: true }).click();
    await arabicIntro.waitFor();
    const phrase = page.locator("#root button").filter({ hasText: "›" }).nth(4);
    await phrase.scrollIntoViewIfNeeded();
    const before = await libraryScroll(page);
    assert.ok(before > 0, "the list is scrolled");
    await phrase.click();
    await page.getByRole("button", { name: "Close", exact: true }).waitFor();
    assert.equal(await arabicIntro.count(), 1, "still on the Arabic section behind the sheet");
    assert.equal(await libraryScroll(page), before, "scroll position kept while the sheet is open");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    assert.equal(await arabicIntro.count(), 1, "still on the Arabic section after closing");
    assert.equal(await libraryScroll(page), before, "scroll position kept after closing");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close(); t.server.close();
  }
});

test("saving a Qur'an passage keeps the Library on the Qur'an section", async () => {
  const t = await signedIn();
  try {
    const { page } = t;
    await page.locator("nav button").filter({ hasText: "Library" }).click();
    await page.getByRole("button", { name: "Qur’an", exact: true }).click();
    const quranIntro = page.getByText("Study Qur’an references inside Dhikr Challenge", { exact: false });
    await quranIntro.waitFor();
    const saved = page.waitForRequest((req) => req.url().endsWith("/rpc/toggle_saved_item"));
    await page.getByRole("button", { name: "Save for later" }).first().click();
    await saved;
    await page.waitForResponse((res) => res.url().endsWith("/rpc/my_dhikr_experience"));
    await page.waitForTimeout(200);
    assert.equal(await quranIntro.count(), 1, "still on the Qur'an section after saving");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close(); t.server.close();
  }
});

test("Ask keeps the question and its results after opening a dhikr or saving a result", async () => {
  const t = await signedIn();
  try {
    const { page } = t;
    const question = "Which dhikr helps me return after a mistake?";
    const results = page.getByText("Matches from the verified library");
    await page.locator("nav button").filter({ hasText: "Ask" }).click();
    await page.getByRole("button", { name: question }).click();
    await results.waitFor();
    await page.getByRole("button", { name: "Open dhikr" }).first().click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    assert.equal(await results.count(), 1, "results still shown after the dhikr sheet closes");
    assert.equal(await page.locator("#ask-library-prompt").inputValue(), question);
    const saved = page.waitForRequest((req) => req.url().endsWith("/rpc/toggle_saved_item"));
    await page.getByRole("button", { name: "Save for later" }).first().click();
    await saved;
    await page.waitForResponse((res) => res.url().endsWith("/rpc/my_dhikr_experience"));
    await page.waitForTimeout(200);
    assert.equal(await results.count(), 1, "results still shown after saving one");
    assert.equal(await page.locator("#ask-library-prompt").inputValue(), question);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close(); t.server.close();
  }
});
