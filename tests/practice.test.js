// Browser tests for Start Dhikr, run against the built dist/ in Chromium.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { startServer, openPage, DIST } = require("./helpers");

let srv;
test.before(async () => { srv = await startServer(); });
test.after(() => srv.server.close());

async function withPage(options, fn) {
  const t = await openPage({ origin: srv.origin, ...options });
  try { await fn(t); } finally { await t.browser.close(); }
}
const count = (page) => page.locator(".dp-count").innerText().then(Number);

test("fresh anonymous visit with Supabase blocked: Start Dhikr renders and counts", async () => {
  await withPage({ blockSupabase: true }, async ({ page, errors, requests }) => {
    await page.goto(srv.origin + "/");
    // Pre-rendered in index.html: visible before any script or cloud response.
    await page.locator("#root [data-start-dhikr]").first().waitFor();
    // Once React loads, the homepage keeps Start Dhikr first and explains accounts calmly.
    await page.getByText("Start Dhikr works fully on this device").waitFor();
    assert.equal(await page.getByText("could not start", { exact: false }).count(), 0);
    await page.locator("#root [data-start-dhikr]").first().click();
    assert.equal(new URL(page.url()).pathname, "/practice");
    await page.locator(".dp-counter").click();
    assert.equal(await count(page), 1);
    assert.deepEqual(errors, []);
    assert.ok(requests.some((r) => r.url.includes("supabase-js")), "the Supabase library was attempted and blocked");
  });
});

test("with every CDN blocked the pre-rendered entry still opens a working practice", async () => {
  await withPage({ blockCdn: true }, async ({ page }) => {
    await page.goto(srv.origin + "/");
    await page.getByText("Start Dhikr works on this device").waitFor();
    await page.locator("[data-start-dhikr]").click();
    await page.locator(".dp-counter").click();
    await page.waitForTimeout(120);
    await page.locator(".dp-counter").click();
    assert.equal(await count(page), 2);
  });
});

test("exact count survives reload, including undo and switching dhikr", async () => {
  await withPage({}, async ({ page }) => {
    await page.goto(srv.origin + "/practice");
    for (let i = 0; i < 7; i++) { await page.locator(".dp-counter").click(); await page.waitForTimeout(100); }
    await page.getByRole("button", { name: "Undo last count" }).click();
    assert.equal(await count(page), 6);
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("button", { name: "Alhamdulillah" }).click();
    await page.locator(".dp-counter").click();
    await page.reload();
    await page.locator(".dp-counter").waitFor();
    assert.equal(await count(page), 1, "current dhikr remembered");
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("button", { name: "SubhanAllah" }).click();
    assert.equal(await count(page), 6, "SubhanAllah count exact after reload");
    // The count is written before anything else happens.
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("dhikr-practice-v1")).counts);
    assert.deepEqual(stored, { subhanallah: 6, alhamdulillah: 1 });
  });
});

test("reset needs a confirmation and can be cancelled", async () => {
  await withPage({}, async ({ page }) => {
    await page.goto(srv.origin + "/practice");
    for (let i = 0; i < 3; i++) { await page.locator(".dp-counter").click(); await page.waitForTimeout(100); }
    await page.getByRole("button", { name: "Reset count" }).click();
    await page.getByRole("button", { name: "Keep count" }).click();
    assert.equal(await count(page), 3);
    await page.getByRole("button", { name: "Reset count" }).click();
    await page.getByRole("button", { name: "Reset to 0" }).click();
    assert.equal(await count(page), 0);
  });
});

test("a single physical tap that double-fires counts once", async () => {
  await withPage({}, async ({ page }) => {
    await page.goto(srv.origin + "/practice");
    await page.locator(".dp-counter").evaluate((el) => { el.click(); el.click(); });
    assert.equal(await count(page), 1);
  });
});

test("offline after first load: practice opens and the count persists (service worker)", async () => {
  await withPage({ serviceWorkers: "allow" }, async ({ page, context }) => {
    await page.goto(srv.origin + "/");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); // now controlled by the service worker
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.locator("#root [data-start-dhikr]").first().click();
    for (let i = 0; i < 4; i++) { await page.locator(".dp-counter").click(); await page.waitForTimeout(100); }
    await context.setOffline(true);
    await page.reload();
    await page.locator(".dp-counter").waitFor();
    assert.equal(await count(page), 4);
    await page.locator(".dp-counter").click();
    assert.equal(await count(page), 5);
  });
});

test("storage unavailable: honest warning, counting still works", async () => {
  await withPage({}, async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
    });
    await page.goto(srv.origin + "/practice");
    await page.getByText("will be lost when this page is closed or refreshed").waitFor();
    await page.locator(".dp-counter").click();
    assert.equal(await count(page), 1);
  });
});

test("optional audio: off by default, and failures never block counting or finishing", async () => {
  const original = fs.readFileSync(path.join(DIST, "practice/content.js"), "utf8");
  // Test-only: pretend one clip passed review but its file is missing / playback is refused.
  const withAudio = original.replace('audio: null,', 'audio: { src: "/audio/missing-for-test.mp3", reviewed: true },');
  await withPage({}, async ({ page, requests }) => {
    await page.goto(srv.origin + "/practice");
    assert.equal(await page.getByRole("button", { name: "Listen" }).count(), 0, "no Listen control for unreviewed audio");
    assert.ok(!requests.some((r) => r.url.endsWith(".mp3")), "no audio fetched without a request");
  });
  for (const mode of ["missing-file", "play-rejected"]) {
    await withPage({}, async ({ page, context, requests }) => {
      await context.route("**/practice/content.js", (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: withAudio }));
      if (mode === "play-rejected") await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("denied", "NotAllowedError")); });
      await page.goto(srv.origin + "/practice");
      await page.locator(".dp-counter").click();
      assert.ok(!requests.some((r) => r.url.endsWith(".mp3")), "audio is not loaded before Listen");
      await page.getByRole("button", { name: "Listen" }).click();
      await page.getByText("Audio couldn’t play. Your count is safe").waitFor();
      await page.waitForTimeout(120);
      await page.locator(".dp-counter").click();
      assert.equal(await count(page), 2, mode);
      await page.getByRole("button", { name: "Finish" }).click();
      await page.getByRole("heading", { name: /You said SubhanAllah 2 times/ }).waitFor();
    });
  }
});

test("finishing shows the meaning card; reflection stays on device; no outbound private data", async () => {
  await withPage({ blockSupabase: true }, async ({ page, requests, context }) => {
    await page.goto(srv.origin + "/");
    await page.locator("#root [data-start-dhikr]").first().click();
    const before = requests.length;
    for (let i = 0; i < 3; i++) { await page.locator(".dp-counter").click(); await page.waitForTimeout(100); }
    await page.getByRole("button", { name: "Finish" }).click();
    await page.getByRole("heading", { name: "What did I just say?" }).waitFor();
    await page.getByRole("heading", { name: /You said SubhanAllah 3 times/ }).waitFor();
    await page.getByRole("table").getByText("Glory be").waitFor();
    const marker = "private-reflection-7f3a";
    await page.getByLabel("One line to carry with you").fill(marker);
    await page.getByRole("button", { name: "Keep on this device" }).click();
    await page.getByText("Kept on this device.").waitFor();
    const stored = await page.evaluate(() => localStorage.getItem("dhikr-practice-v1"));
    assert.ok(stored.includes(marker));
    await page.waitForTimeout(500);
    const during = requests.slice(before);
    assert.deepEqual(during.filter((r) => r.method !== "GET"), [], "no writes of any kind during practice");
    for (const r of requests) {
      const blob = r.url + r.postData + JSON.stringify(r.headers);
      assert.ok(!blob.includes(marker), `reflection leaked in ${r.url}`);
      assert.ok(!/subhanallah["']?\s*:\s*3|count=3/.test(blob), `count leaked in ${r.url}`);
    }
    assert.ok(during.every((r) => r.url.startsWith(srv.origin)), "practice makes no third-party requests: " + during.map((r) => r.url).join(", "));
    // Gentle next step goes to the optional account journey without losing anything.
    await page.getByRole("button", { name: "Continue the 30-day journey" }).click();
    assert.equal(await page.locator("#dhikr-practice").isHidden(), true);
  });
});

test("keyboard only: open, count, undo, close with focus returned", async () => {
  await withPage({}, async ({ page }) => {
    await page.goto(srv.origin + "/");
    await page.locator("#root [data-start-dhikr]").first().waitFor();
    let found = false;
    for (let i = 0; i < 15 && !found; i++) {
      await page.keyboard.press("Tab");
      found = await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute("data-start-dhikr"));
    }
    assert.ok(found, "Start Dhikr is reachable by Tab");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement && document.activeElement.classList.contains("dp-counter"));
    await page.keyboard.press("Space"); await page.waitForTimeout(110);
    await page.keyboard.press("Enter"); await page.waitForTimeout(110);
    await page.keyboard.press("Space");
    assert.equal(await count(page), 3);
    const label = await page.locator(".dp-counter").getAttribute("aria-label");
    assert.match(label, /3 of 33/);
    await page.keyboard.press("Tab"); // Undo
    await page.keyboard.press("Enter");
    assert.equal(await count(page), 2);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#dhikr-practice").isHidden(), true);
    await page.waitForFunction(() => location.pathname === "/" && document.activeElement && document.activeElement.hasAttribute("data-start-dhikr"), null, { timeout: 3000 });
  });
});

test("touch: phone-sized tap targets and one-handed counting", async () => {
  await withPage({ contextOptions: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }, async ({ page }) => {
    await page.goto(srv.origin + "/practice");
    for (let i = 0; i < 3; i++) { await page.locator(".dp-counter").tap(); await page.waitForTimeout(100); }
    assert.equal(await count(page), 3);
    const box = await page.locator(".dp-counter").boundingBox();
    assert.ok(box.width >= 150 && box.y + box.height <= 844, "large counter fully on screen without scrolling");
    const small = await page.$$eval("#dhikr-practice button, #dhikr-practice select", (els) => els.filter((el) => el.offsetParent).map((el) => { const r = el.getBoundingClientRect(); return { t: el.textContent.trim() || el.getAttribute("aria-label"), w: r.width, h: r.height }; }).filter((r) => r.h < 44 || r.w < 44));
    assert.deepEqual(small, [], "all controls at least 44×44 CSS px");
  });
});

test("counter's accessible name starts with its visible text, with and without a goal (WCAG 2.5.3)", async () => {
  const axeSource = fs.readFileSync(path.join(__dirname, ".vendor/axe.min.js"), "utf8");
  await withPage({ blockSupabase: true }, async ({ page }) => {
    // The full-screen scan below runs with Context & source open, where the counter is scrolled out of view; check it here in view.
    const check = async (visible) => {
      const counter = page.locator(".dp-counter");
      assert.equal((await counter.innerText()).replace(/\s+/g, " ").trim(), visible);
      const name = await counter.getAttribute("aria-label");
      assert.ok(name.replace(/[.,]/g, "").startsWith(visible), `"${name}" starts with "${visible}"`);
      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(() => window.axe.run(".dp-counter-area", { runOnly: { type: "rule", values: ["label-content-name-mismatch"] } }));
      assert.deepEqual(result.violations.map((v) => v.id), [], visible);
      assert.equal(result.passes.length, 1, "the rule ran on the counter");
    };
    await page.goto(srv.origin + "/practice");
    for (let i = 0; i < 3; i++) { await page.locator(".dp-counter").click(); await page.waitForTimeout(110); }
    await check("3 of 33");
    await page.getByRole("button", { name: /^3 of 33, count SubhanAllah/ }).waitFor();
    await page.locator(".dp-goal-select select").selectOption("none");
    await check("3 tap");
    await page.locator(".dp-counter").click();
    await check("4 tap");
    await page.getByRole("button", { name: /^4, tap to count SubhanAllah/ }).waitFor();
  });
});

test("RTL Arabic, 320px reflow and 200% text without horizontal scrolling", async () => {
  await withPage({ contextOptions: { viewport: { width: 320, height: 640 } } }, async ({ page }) => {
    await page.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; }); });
    await page.goto(srv.origin + "/practice");
    const ar = page.locator(".dp-arabic");
    assert.equal(await ar.getAttribute("dir"), "rtl");
    assert.equal(await ar.getAttribute("lang"), "ar");
    assert.equal(await ar.evaluate((el) => getComputedStyle(el).direction), "rtl");
    await page.getByRole("button", { name: /Display/ }).click();
    for (let i = 0; i < 6; i++) { const b = page.getByRole("button", { name: "Larger", exact: true }); if (await b.isDisabled()) break; await b.click(); }
    await page.getByRole("button", { name: /Context & source/ }).click();
    const overflow = await page.evaluate(() => { const r = document.getElementById("dhikr-practice"); return r.scrollWidth - r.clientWidth; });
    assert.ok(overflow <= 0, `horizontal overflow of ${overflow}px`);
    await page.locator(".dp-counter").click();
    assert.equal(await count(page), 1);
  });
});

test("display preferences: transliteration and meaning optional, themes persist", async () => {
  await withPage({}, async ({ page }) => {
    await page.goto(srv.origin + "/practice");
    await page.getByRole("button", { name: /Display/ }).click();
    await page.getByRole("switch", { name: "Show transliteration" }).click();
    await page.getByRole("switch", { name: "Show meaning" }).click();
    await page.getByRole("button", { name: "High contrast" }).click();
    await page.reload();
    assert.equal(await page.locator(".dp-translit").count(), 0);
    assert.equal(await page.locator(".dp-meaning").count(), 0);
    assert.equal(await page.locator("#dhikr-practice").getAttribute("data-theme"), "contrast");
  });
});

test("returning after a week: no streak, missed-day or catch-up language", async () => {
  await withPage({ blockSupabase: true }, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("dhikr-practice-v1", JSON.stringify({ v: 1, current: "subhanallah", counts: { subhanallah: 12 }, goals: {}, prefs: {}, reflections: [{ id: "subhanallah", text: "x", at: "2026-11-20" }] })));
    await page.goto(srv.origin + "/");
    await page.getByText("Start Dhikr works fully on this device").waitFor();
    await page.locator("#root [data-start-dhikr]").first().click();
    assert.equal(await count(page), 12);
    await page.getByRole("button", { name: "Finish" }).click();
    const practice = (await page.locator("#dhikr-practice").innerText()).toLowerCase();
    for (const word of ["streak", "you missed", "broke your", "fell behind", "days in a row", "rank", "leaderboard", "points", "score"]) {
      assert.ok(!practice.replace("no streak to keep", "").includes(word), `practice says “${word}”`);
    }
    assert.ok(practice.includes("no streak to keep"));
    const page_ = (await page.locator("body").innerText()).toLowerCase();
    for (const warning of ["streak lost", "you missed", "lost your streak", "broke your streak"]) assert.ok(!page_.includes(warning), `page says “${warning}”`);
  });
});

test("reviewer mode shows flagged items; public mode hides them", async () => {
  await withPage({}, async ({ page }) => {
    await page.goto(srv.origin + "/practice");
    await page.getByRole("button", { name: "Change" }).click();
    assert.equal(await page.getByRole("button", { name: "Salawat" }).count(), 0);
    await page.goto(srv.origin + "/practice?review=1");
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("button", { name: "Salawat" }).click();
    await page.getByText("Reviewer mode — awaiting qualified review").waitFor();
  });
});

test("automated accessibility scan (axe, WCAG 2.2 A/AA rules) on each screen and theme", async () => {
  const axeSource = fs.readFileSync(path.join(__dirname, ".vendor/axe.min.js"), "utf8");
  await withPage({ blockSupabase: true }, async ({ page }) => {
    const scan = async (label) => {
      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(() => window.axe.run(document.getElementById("dhikr-practice") && !document.getElementById("dhikr-practice").hidden ? "#dhikr-practice" : document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
      const violations = result.violations.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
      assert.deepEqual(violations, [], violations.join("\n"));
    };
    await page.goto(srv.origin + "/");
    await page.getByText("Start Dhikr works fully on this device").waitFor();
    await page.locator("#root [data-start-dhikr]").first().click();
    await page.getByRole("button", { name: /Context & source/ }).click();
    await scan("practice calm");
    await page.getByRole("button", { name: /Display/ }).click();
    await scan("display panel");
    for (const theme of ["Light", "High contrast"]) { await page.getByRole("button", { name: theme }).click(); await scan(`practice ${theme}`); }
    await page.getByRole("button", { name: "Finish" }).click();
    await scan("meaning card");
  });
});
