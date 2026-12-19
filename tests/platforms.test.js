// The public /platforms page, linked from the homepage as "Platform details".
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, openPage } = require("./helpers");

test("public /platforms scrolls to every platform on a phone and keeps its header on screen", async () => {
  const { server, origin } = await startServer();
  const t = await openPage({ origin, contextOptions: { viewport: { width: 375, height: 667 } } });
  try {
    const { page } = t;
    await page.goto(origin + "/platforms");
    await page.getByRole("button", { name: "Install / Open" }).waitFor({ timeout: 15000 });
    const last = page.locator(".platform-card").last();
    assert.equal(await last.locator(".platform-name").innerText(), "Linux");
    const inView = () => last.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });
    assert.equal(await inView(), false, "the last platform starts below the fold");
    await page.mouse.move(187, 400);
    for (let i = 0; i < 12 && !(await inView()); i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(150); }
    assert.equal(await inView(), true, "scrolling reaches the last platform");
    const header = await page.locator(".public-platform-brand").boundingBox();
    assert.equal(Math.round(header.y), 0, "the header with Open practice stays at the top while scrolling");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close();
    server.close();
  }
});
