// Existing signed-in routes must behave the same as the production artifact.
// Each page is rendered from the recorded baseline (main@53d90fc) and from the
// new build with the same fake session and fake Supabase answers, and the
// visible text is compared.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, openPage, baselineDist, fakeSessionScript, fakeSupabaseRoutes, FAKE_SUPABASE, DIST } = require("./helpers");

const TABS = ["Today", "Circles", "Journey", "Library", "Ask"];

async function captureSignedIn(dist) {
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE, dist });
  const t = await openPage({ origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes });
  try {
    await t.page.addInitScript(fakeSessionScript());
    await t.page.goto(origin + "/");
    await t.page.getByText("Welcome back, Amina").waitFor({ timeout: 15000 });
    const out = {};
    for (const tab of TABS) {
      await t.page.locator("nav button").filter({ hasText: tab }).click();
      await t.page.waitForTimeout(400);
      // Mask the clock-dependent greeting window so both runs compare fairly.
      out[tab] = (await t.page.locator("#root").innerText()).replace(/\d{1,2}:\d{2}/g, "hh:mm");
    }
    await t.page.goto(origin + "/platforms");
    await t.page.waitForTimeout(800);
    out.platforms = await t.page.locator("#root").innerText();
    return { out, errors: t.errors, page: t.page, t, server };
  } catch (error) {
    await t.browser.close(); server.close();
    throw error;
  }
}

test("signed-in Today, Circles, Journey, Library, Ask and /platforms are unchanged", async () => {
  const before = await captureSignedIn(baselineDist());
  const after = await captureSignedIn(DIST);
  try {
    assert.deepEqual(before.errors, []);
    assert.deepEqual(after.errors, []);
    for (const key of Object.keys(before.out)) {
      // Intentional difference for the two quarantined audio items (see audio-quarantine.test.js).
      let actual = after.out[key], expected = before.out[key];
      if (key === "Today") {
        actual = actual.replace("Arabic audio pending verification", "Arabic-only recitation available");
        // "Challenge" now means the shared one at /challenge, so this page says "dhikr".
        expected = expected.replace("TODAY’S DAILY CHALLENGE", "TODAY’S DHIKR").replace("TODAY'S CHALLENGE · DAY", "TODAY’S DHIKR · DAY");
      }
      if (key === "Circles") expected = expected.replace("See who has shown up for today’s challenge", "See who has shown up today").replace("engaged with today’s Daily Challenge.", "taken part today.");
      assert.equal(actual, expected, `${key} differs from production`);
    }
    assert.match(after.out.Circles, /Family circle/);
  } finally {
    for (const run of [before, after]) { await run.t.browser.close(); run.server.close(); }
  }
});

test("signed-in menu offers Start Dhikr, which opens and closes without leaving the app", async () => {
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE });
  const t = await openPage({ origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes });
  try {
    await t.page.addInitScript(fakeSessionScript());
    await t.page.goto(origin + "/");
    await t.page.getByText("Welcome back, Amina").waitFor({ timeout: 15000 });
    await t.page.getByRole("button", { name: "Open menu" }).click();
    await t.page.getByRole("button", { name: /Start Dhikr/ }).click();
    await t.page.locator(".dp-counter").click();
    assert.equal(await t.page.locator(".dp-count").innerText(), "1");
    await t.page.getByRole("button", { name: "Back" }).click();
    await t.page.getByText("Welcome back, Amina").waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close(); server.close();
  }
});
