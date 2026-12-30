// The challenge, Quran reader, Sunnah section and zakat guide, against dist/ in Chromium.
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { startServer, openPage } = require("./helpers");

let srv;
test.before(async () => { srv = await startServer(); });
test.after(() => srv.server.close());
async function withPage(options, fn) {
  const t = await openPage({ origin: srv.origin, ...options });
  try { await fn(t); } finally { await t.browser.close(); }
}
const PHONE = { contextOptions: { viewport: { width: 375, height: 740 }, timezoneId: "America/Chicago", locale: "en-US" } };
const AXE = fs.readFileSync(path.join(__dirname, ".vendor/axe.min.js"), "utf8");
const axe = (page) => page.evaluate(async (src) => { if (!window.axe) (0, eval)(src); return (await window.axe.run("#dhikr-companion")).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" ")}`); }, AXE);
const wide = (page) => page.evaluate(() => { const r = document.querySelector("#dhikr-companion"); return r.scrollWidth - r.clientWidth; });
// A tenth of a second of silence, so no test depends on the audio hosts.
const SILENCE = (() => { const b = Buffer.alloc(44 + 1600); b.write("RIFF", 0); b.writeUInt32LE(1636, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(1600, 40); return b; })();
const surah = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, `../web/quran/v1/${String(n).padStart(3, "0")}.json`), "utf8"));

test("the Quran text is exactly the published text", () => {
  const ar = [], en = [];
  for (let n = 1; n <= 114; n++) { const s = surah(n); ar.push(...s.ar); en.push(...s.en.map((e) => e.join("|"))); }
  const sha = (a) => crypto.createHash("sha256").update(a.join("\n")).digest("hex");
  assert.equal(ar.length, 6236);
  assert.equal(sha(ar), "7f429d485cb43f0ac78e2830789f6634709725010922c535035a221e531708de");
  assert.equal(sha(en), "196369fc26c16d4d7cc77ef587ed237c7c767c04c992313ac25ab6c43b81bdfd");
});

test("a new visitor sees the challenge, does it, and is told when the next one opens", async () => {
  await withPage(PHONE, async ({ page, errors }) => {
    await page.clock.setFixedTime(new Date("2026-12-30T18:00:00Z"));
    await page.goto(srv.origin + "/");
    await page.locator(".lp-card").getByText("Say SubhanAllah 10 times").waitFor();
    await page.getByRole("link", { name: "See the challenge" }).click();
    assert.equal(new URL(page.url()).pathname, "/challenge");
    await page.getByText("Until Saturday").waitFor();
    assert.deepEqual(await axe(page), []);
    assert.equal(await wide(page), 0);
    await page.locator("#cp-begin").click();
    await page.locator("#dp-goal-line").getByText("Your goal: 10").waitFor();
    for (let i = 0; i < 10; i++) { await page.locator(".dp-counter").click(); await page.clock.setFixedTime(new Date(Date.parse("2026-12-30T18:00:01Z") + i * 1000)); }
    await page.getByRole("button", { name: "Done" }).click(); // reaching the amount is one tap from finished
    await page.getByText("Done. The next challenge opens on Saturday.").waitFor();
    await page.reload();
    await page.getByText("Done. The next challenge opens on Saturday.").waitFor();
    await page.locator("#cp-undo").click();
    await page.locator("#cp-did").waitFor();
    // The challenge's amount never replaces the person's own goal.
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("dhikr-practice-v1")).goals), {});
    assert.deepEqual(errors, []);
  });
});

test("everyone gets the same challenge, it changes every three days, and it opens the Quran when asked", async () => {
  await withPage(PHONE, async ({ page }) => {
    await page.goto(srv.origin + "/challenge");
    const seen = await page.evaluate(() => Array.from({ length: 33 }, (_, i) => { const c = window.DhikrCompanion.challenge(new Date(2026, 11, 30 + i, 23, 59)); return [c.number, c.ask, c.nextLabel]; }));
    assert.deepEqual(seen.map((s) => s[0]), Array.from({ length: 33 }, (_, i) => Math.floor(i / 3) + 1));
    assert.equal(seen[6][1], "Say Astaghfirullah 30 times");
    assert.equal(seen[9][1], "Read 5 verses of the Quran");
    assert.equal(seen[30][1], seen[0][1], "the round begins again");
    await page.clock.setFixedTime(new Date("2027-01-05T18:00:00Z"));
    await page.reload();
    await page.locator("#cp-begin").click();
    await page.locator("#dp-goal-line").getByText("Your goal: 30").waitFor();
    assert.equal(await page.locator(".dp-goal-select select").inputValue(), "30");
    await page.goBack();
    await page.locator("#cp-small").click();
    await page.locator("#dp-goal-line").getByText("Your goal: 10").waitFor();
    await page.clock.setFixedTime(new Date("2027-01-08T18:00:00Z"));
    await page.goto(srv.origin + "/challenge");
    await page.locator("#cp-begin").click();
    await page.getByRole("button", { name: /Al-Baqara/ }).waitFor();
  });
});

test("sharing sends the challenge and its reminder, never what the person did", async () => {
  await withPage(PHONE, async ({ page }) => {
    await page.addInitScript(() => { navigator.share = (d) => { window.shared = d; return Promise.resolve(); }; });
    await page.clock.setFixedTime(new Date("2026-12-30T18:00:00Z"));
    await page.goto(srv.origin + "/challenge");
    await page.locator("#cp-did").click();
    await page.locator("#cp-share").click();
    const shared = await page.evaluate(() => window.shared);
    assert.equal(shared.url, "https://dhikrchallenge.com/challenge");
    assert.match(shared.text, /Say SubhanAllah 10 times\.\n“Glory be to Allah”/);
    assert.doesNotMatch(shared.text, /done|did it/i);
    const ics = await page.evaluate(() => window.DhikrCompanion.reminderFile());
    assert.match(ics, /DTSTART:20270102T090000\r\n/);
    assert.match(ics, /RRULE:FREQ=DAILY;INTERVAL=3;COUNT=20/);
  });
});

test("the Quran reader finds a surah, and remembers the place", async () => {
  await withPage(PHONE, async ({ page, errors }) => {
    await page.goto(srv.origin + "/quran");
    await page.locator("#cp-search").fill("kahf");
    assert.equal(await page.locator(".cp-row").count(), 1);
    assert.deepEqual(await axe(page), []);
    await page.locator(".cp-row").click();
    await page.locator(".cp-ayah").first().waitFor();
    assert.equal(await page.locator(".cp-ayah").count(), 110);
    // The opening Bismillah stands alone, and together they are the published verse.
    const opening = await page.locator(".cp-opening").innerText();
    const first = (await page.locator(".cp-ayah .cp-arabic").first().evaluate((e) => e.firstChild.textContent)).trim();
    assert.equal(opening + " " + first, surah(18).ar[0]);
    assert.equal(await wide(page), 0);
    await page.evaluate(() => document.querySelector("[data-ayah='30']").scrollIntoView());
    await page.waitForTimeout(500);
    await page.locator("#cp-all").click();
    await page.getByText(/Al-Kahf, verse (29|30)/).waitFor();
    await page.goto(srv.origin + "/quran#9:1");
    await page.locator(".cp-ayah").first().waitFor();
    assert.equal(await page.locator(".cp-opening").count(), 0, "At-Tawba has no opening Bismillah");
    assert.deepEqual(errors, []);
  });
});

test("listening plays verse after verse, in Arabic, English or both, and lights the verse", async () => {
  await withPage(PHONE, async ({ page, errors }) => {
    await page.addInitScript(() => {
      window.played = [];
      HTMLMediaElement.prototype.play = function () { window.played.push(this.src); window.el = this; this.dispatchEvent(new Event("play")); return Promise.resolve(); };
      HTMLMediaElement.prototype.pause = function () { this.dispatchEvent(new Event("pause")); };
    });
    await page.route(/verses\.quran\.com|quranenc\.com/, (r) => r.fulfill({ contentType: "audio/wav", headers: { "access-control-allow-origin": "*" }, body: SILENCE }));
    const next = () => page.evaluate(() => window.el.dispatchEvent(new Event("ended")));
    const played = () => page.evaluate(() => window.played.map((u) => u.replace("https://", "")));
    await page.goto(srv.origin + "/quran#112:1");
    await page.locator("#cp-play").click();
    await next();
    assert.deepEqual(await played(), ["verses.quran.com/Alafasy/mp3/001001.mp3", "verses.quran.com/Alafasy/mp3/112001.mp3"], "the Bismillah comes first");
    await next();
    await page.locator("[data-ayah='2'].cp-playing").waitFor();
    assert.match(await page.locator("#cp-now").innerText(), /^Verse 2 of 4$/);
    await page.locator("#cp-voice-btn").click();
    await page.locator("[data-mode=both]").click();
    await next();
    assert.deepEqual((await played()).slice(-2), ["verses.quran.com/Alafasy/mp3/112002.mp3", "d.quranenc.com/data/audio/english_rwwad/112002.mp3"]);
    assert.deepEqual(await axe(page), []);
    await page.locator("#cp-play").click();
    await page.getByRole("button", { name: "Listen", exact: true }).waitFor();
    await page.locator("[data-ayah='4'] .cp-play-verse").click();
    await next(); await next();
    assert.equal(await page.locator(".cp-playing").count(), 0, "it stops at the end of the surah");
    assert.equal(await wide(page), 0);
    assert.deepEqual(errors, []);
  });
});

test("the menu is the same on every screen", async () => {
  await withPage(PHONE, async ({ page }) => {
    await page.goto(srv.origin + "/challenge");
    for (const [name, route] of [["Quran", "/quran"], ["Prayer", "/prayer"], ["Count", "/practice"], ["Challenge", "/challenge"]]) {
      await page.locator(".sl-tab:visible", { hasText: name }).click();
      assert.equal(new URL(page.url()).pathname, route);
      assert.equal(await page.locator(".sl-tab[aria-current]:visible").innerText(), name);
      assert.equal(await page.locator(".dp-root:visible").count(), 1);
    }
  });
});

test("the whole Quran can be kept and read with no connection", async () => {
  await withPage({ ...PHONE, serviceWorkers: "allow" }, async ({ page }) => {
    await page.goto(srv.origin + "/quran");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.locator("#cp-offline").click();
    await page.getByText("Done. The whole Quran is on this device.").waitFor();
    await page.context().setOffline(true);
    await page.goto(srv.origin + "/quran#114:1");
    await page.locator(".cp-ayah").nth(5).waitFor();
    assert.equal(await page.locator(".cp-ayah").count(), 6);
  });
});

test("Sunnah and zakat stay hidden until reviewed, and open for a reviewer", async () => {
  await withPage(PHONE, async ({ page }) => {
    await page.goto(srv.origin + "/sunnah");
    await page.getByText("Being reviewed").waitFor();
    assert.deepEqual(await page.locator(".sl-tab").allInnerTexts(), ["Challenge", "Quran", "Prayer", "Count"]);
    await page.goto(srv.origin + "/zakat");
    await page.getByText("Being reviewed").waitFor();
    assert.equal(await page.locator("[data-zakat]").count(), 0);
    await page.goto(srv.origin + "/sunnah?review=1");
    await page.locator("#cp-keep").click();
    await page.locator(".cp-kept").getByText("Keep one small deed going").waitFor();
    assert.deepEqual(await axe(page), []);
    await page.goto(srv.origin + "/zakat?review=1");
    await page.locator("[data-zakat=cash]").fill("10,000");
    await page.locator("[data-zakat=debts]").fill("2000.50");
    await page.locator("[data-basis=silver]").click();
    await page.locator("[data-zakat=price]").fill("1");
    await page.locator("#cp-result").getByText("199.99").waitFor();
    assert.deepEqual(await axe(page), []);
    assert.equal(await page.evaluate(() => /10,000|2000/.test(JSON.stringify(localStorage))), false, "amounts are never stored");
  });
});
