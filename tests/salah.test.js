// Prayer times, qibla, calendar alerts and the 30-day path, against dist/ in Chromium.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { startServer, openPage, fakeSessionScript, fakeSupabaseRoutes, FAKE_SUPABASE } = require("./helpers");

let srv;
test.before(async () => { srv = await startServer(); });
test.after(() => srv.server.close());
async function withPage(options, fn) {
  const t = await openPage({ origin: srv.origin, ...options });
  try { await fn(t); } finally { await t.browser.close(); }
}
const PHONE = { viewport: { width: 375, height: 740 } };
const CHICAGO = { name: "Chicago", lat: 41.8781, lon: -87.6298, tz: "America/Chicago" };
const save = (page, extra) => page.addInitScript((s) => { if (!localStorage.getItem("dhikr-salah-v1")) localStorage.setItem("dhikr-salah-v1", JSON.stringify(s)); }, { v: 1, place: CHICAGO, method: "auto", asr: "Shafi", hijri: 0, path: [], ...extra });
const AXE = fs.readFileSync(path.join(__dirname, ".vendor/axe.min.js"), "utf8");
const axe = (page) => page.evaluate(async (src) => { if (!window.axe) (0, eval)(src); return (await window.axe.run("#dhikr-salah")).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`); }, AXE);

test("choosing a city shows that city's times, whatever zone the device is in", async () => {
  await withPage({ contextOptions: { ...PHONE, timezoneId: "Asia/Tokyo", locale: "en-US" } }, async ({ page, errors, requests }) => {
    await page.clock.setFixedTime(new Date("2026-12-30T18:30:00Z")); // 12:30 PM in Chicago
    await page.goto(srv.origin + "/prayer");
    await page.locator("#sl-city").selectOption({ label: "Chicago" });
    await page.locator(".sl-next-name").waitFor();
    assert.equal(await page.locator(".sl-next-name").innerText(), "Asr");
    const times = await page.locator(".sl-times li").evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, " ")));
    assert.match(times[0], /^Fajr 5:5[3-5] AM$/);
    assert.match(times[2], /^Dhuhr 11:5\d AM$/);
    assert.match(times[4], /^Maghrib 4:2[89] PM$/);
    assert.match(await page.locator("#sl-bearing").innerText(), /^49° clockwise from north \(northeast\)/);
    await page.getByText("Ramadan is expected in 40 days").waitFor();
    assert.deepEqual(errors, []);
    assert.ok(!requests.some((r) => /41\.87|87\.62/.test(r.url + r.postData)), "location never leaves the device");
    await page.reload();
    await page.locator(".sl-next-name").waitFor();
    await page.getByRole("button", { name: "Change location" }).click();
    await page.locator("#sl-city").selectOption({ label: "Makkah" });
    await page.getByText("You are in Makkah.").waitFor();
  });
});

test("the location button rounds what it keeps, and a refusal leaves the city list", async () => {
  await withPage({ contextOptions: { ...PHONE, geolocation: { latitude: 43.653225, longitude: -79.383186 }, permissions: ["geolocation"], timezoneId: "America/Toronto" } }, async ({ page }) => {
    await page.goto(srv.origin + "/prayer");
    await page.locator("#sl-locate").click();
    await page.locator(".sl-next-name").waitFor();
    const place = await page.evaluate(() => JSON.parse(localStorage.getItem("dhikr-salah-v1")).place);
    assert.deepEqual([place.lat, place.lon, place.tz], [43.65, -79.38, "America/Toronto"]);
  });
  await withPage({ contextOptions: PHONE }, async ({ page }) => {
    await page.goto(srv.origin + "/prayer");
    await page.locator("#sl-locate").click();
    await page.getByText("Location wasn’t shared").waitFor();
    assert.equal(await page.locator("#sl-city").isVisible(), true);
  });
});

test("after Isha the next prayer is tomorrow's Fajr, and Hanafi Asr is later", async () => {
  await withPage({ contextOptions: PHONE }, async ({ page }) => {
    await save(page);
    await page.clock.setFixedTime(new Date("2026-12-31T03:00:00Z")); // 9 PM in Chicago
    await page.goto(srv.origin + "/prayer");
    assert.equal(await page.locator(".sl-next-name").innerText(), "Fajr");
    assert.match(await page.locator(".sl-next-time").innerText(), /tomorrow/);
    const asr = () => page.locator("[data-prayer=asr]").getAttribute("data-time").then(Date.parse);
    const early = await asr();
    await page.locator("#sl-match").click();
    await page.getByLabel("Asr").selectOption("Hanafi");
    assert.ok((await asr()) - early > 20 * 60000);
  });
});

test("Ramadan shows the fast's times, and the Hijri day can follow the local announcement", async () => {
  await withPage({ contextOptions: PHONE }, async ({ page }) => {
    await save(page);
    await page.clock.setFixedTime(new Date("2027-02-08T18:00:00Z"));
    await page.goto(srv.origin + "/prayer");
    await page.getByText("Ramadan day 1.").waitFor();
    await page.locator("#sl-match").click();
    await page.getByLabel("Hijri date").selectOption("-1");
    await page.getByText("Ramadan is expected in 1 day").waitFor();
  });
});

test("the calendar file holds 30 days of five prayers with an alert each", async () => {
  await withPage({ contextOptions: PHONE }, async ({ page }) => {
    await save(page);
    await page.goto(srv.origin + "/prayer");
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#sl-calendar").click()]);
    assert.equal(download.suggestedFilename(), "prayer-times.ics");
    const ics = fs.readFileSync(await download.path(), "utf8");
    assert.equal(ics.match(/BEGIN:VEVENT/g).length, 150);
    assert.equal(ics.match(/BEGIN:VALARM/g).length, 150);
    assert.equal(new Set(ics.match(/UID:.+/g)).size, 150);
    assert.match(ics, /DTSTART:\d{8}T\d{6}Z\r\n/);
  });
});

test("the path moves one day at a time, waits for the person, and never mentions missed days", async () => {
  await withPage({ contextOptions: PHONE }, async ({ page, errors }) => {
    await page.clock.setFixedTime(new Date("2027-01-02T18:00:00Z"));
    await page.goto(srv.origin + "/path");
    await page.getByText("Day 1 of 30").waitFor();
    await page.locator("#sl-begin").click();
    await page.locator(".dp-counter").click();
    assert.equal(new URL(page.url()).pathname, "/practice");
    await page.getByRole("button", { name: "Back" }).click();
    await page.waitForURL("**/path");
    await page.locator("#sl-done").click();
    await page.getByText("Today is kept.").waitFor();
    assert.equal(await page.locator("#sl-done").count(), 0, "one day at a time");
    await page.clock.setFixedTime(new Date("2027-01-09T18:00:00Z")); // a week away
    await page.reload();
    await page.getByText("Day 2 of 30").waitFor();
    assert.doesNotMatch(await page.locator("#dhikr-salah").innerText(), /streak|score|missed \d|behind/i);
    assert.deepEqual(errors, []);
  });
});

test("all 30 days use only publicly approved dhikr, and finishing offers a fresh start", async () => {
  await withPage({ contextOptions: PHONE }, async ({ page }) => {
    const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10));
    await save(page, { path: days });
    await page.goto(srv.origin + "/path?review=1");
    await page.getByText("You have walked all 30 days.").waitFor();
    await page.getByRole("button", { name: "Begin again" }).click();
    for (let i = 0; i < 30; i++) {
      await page.evaluate((path) => { const s = JSON.parse(localStorage.getItem("dhikr-salah-v1")); s.path = path; localStorage.setItem("dhikr-salah-v1", JSON.stringify(s)); DhikrSalah.open("path", { fromHistory: true }); }, days.slice(0, i));
      const title = await page.locator("#sl-path-title").innerText();
      assert.ok(["SubhanAllah", "Alhamdulillah", "Allahu Akbar", "Astaghfirullah", "La hawla wa la quwwata illa billah"].includes(title), title);
    }
  });
});

test("home, menu, tabs and Back all lead where they say, including signed in", async () => {
  await withPage({ contextOptions: PHONE }, async ({ page }) => {
    await page.goto(srv.origin + "/");
    await page.getByText("so do prayer times").waitFor();
    await page.locator("#root [data-open-salah=prayer]").click();
    assert.equal(new URL(page.url()).pathname, "/prayer");
    await page.locator("[data-tab=challenge]:visible").click();
    await page.locator(".cp-path a").click();
    assert.equal(new URL(page.url()).pathname, "/path");
    assert.equal(await page.locator(".dp-root:visible").count(), 1);
    await page.keyboard.press("Escape");
    await page.waitForURL("**/challenge");
    await page.locator("#cp-begin").waitFor();
    await page.keyboard.press("Escape");
    await page.waitForURL(srv.origin + "/");
    assert.equal(await page.locator("#dhikr-salah").isHidden(), true);
    assert.equal(await page.locator("#root").getAttribute("inert"), null);
  });
  const signed = await startServer({ apiConfig: FAKE_SUPABASE });
  try {
    const t = await openPage({ origin: signed.origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes, contextOptions: PHONE });
    await t.page.addInitScript(fakeSessionScript());
    await t.page.goto(signed.origin + "/");
    await t.page.locator(".menu-toggle").click();
    await t.page.locator("#app-menu [data-open-salah=prayer]").click();
    await t.page.locator("#sl-city").waitFor();
    await t.browser.close();
  } finally { signed.server.close(); }
});

test("readable and usable at 320px and desktop in every theme", async () => {
  for (const viewport of [{ width: 320, height: 640 }, { width: 1280, height: 800 }]) {
    await withPage({ contextOptions: { viewport } }, async ({ page }) => {
      await save(page);
      for (const theme of ["calm", "light", "contrast"]) {
        await page.goto(srv.origin + "/practice");
        await page.evaluate((t) => localStorage.setItem("dhikr-practice-v1", JSON.stringify({ v: 1, counts: {}, prefs: { theme: t } })), theme);
        for (const route of ["/prayer", "/path"]) {
          await page.goto(srv.origin + route);
          await page.locator("#dhikr-salah .dp-card").first().waitFor();
          if (route === "/prayer") await page.locator("#sl-match").click();
          assert.deepEqual(await axe(page), [], `${theme} ${route} ${viewport.width}`);
          assert.ok(await page.evaluate(() => { const e = document.querySelector("#dhikr-salah"); return e.scrollWidth <= e.clientWidth; }), `no sideways scroll ${route} ${viewport.width}`);
        }
      }
    });
  }
});
