// The public /platforms page must expose its title, sections and platforms as
// headings inside a main landmark, so screen reader users can move through it.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { startServer, openPage } = require("./helpers");

test("public /platforms has one main landmark and a heading for the page, each section and each platform", async () => {
  const { server, origin } = await startServer();
  const { browser, page, errors } = await openPage({ origin, contextOptions: { viewport: { width: 375, height: 667 } } });
  try {
    await page.goto(origin + "/platforms");
    await page.getByRole("button", { name: "Install / Open" }).waitFor({ timeout: 15000 });

    const main = page.getByRole("main");
    assert.equal(await main.count(), 1, "one main landmark");
    assert.equal(await page.getByRole("main", { name: "Platforms & Apps" }).count(), 1, "the main landmark is named by the page title");

    const headings = (level) => main.getByRole("heading", { level }).allInnerTexts();
    assert.deepEqual(await headings(1), ["Platforms & Apps"]);
    assert.deepEqual(await headings(2), ["Mobile & Tablet", "Web & Progressive Web App", "Desktop"]);
    assert.deepEqual(await headings(3), ["iPhone", "iPad", "Android Phone", "Android Tablet", "Web / PWA", "macOS", "Windows", "Linux"]);

    await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, ".vendor/axe.min.js"), "utf8") });
    const result = await page.evaluate(() => window.axe.run(document, { runOnly: { type: "rule", values: ["landmark-one-main", "page-has-heading-one", "heading-order", "empty-heading"] } }));
    assert.deepEqual(result.violations.map((v) => v.id), []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
});
