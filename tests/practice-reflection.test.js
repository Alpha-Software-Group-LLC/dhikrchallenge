// An unsaved reflection on "What did I just say?" survives everything that
// re-renders that screen: Display changes and a count from another tab.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, openPage } = require("./helpers");

let srv;
test.before(async () => { srv = await startServer(); });
test.after(() => srv.server.close());

async function withPage(options, fn) {
  const t = await openPage({ origin: srv.origin, ...options });
  try { await fn(t); } finally { await t.browser.close(); }
}

const DRAFT = "Gratitude for the small things today";

async function finishWithDraft(page) {
  await page.goto(srv.origin + "/practice");
  await page.locator(".dp-counter").click();
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("heading", { name: "What did I just say?" }).waitFor();
  await page.getByLabel("One line to carry with you").fill(DRAFT);
}

test("Display changes on the meaning screen keep a reflection that is still being written", async () => {
  await withPage({}, async ({ page, errors }) => {
    await finishWithDraft(page);
    const reflection = page.getByLabel("One line to carry with you");
    await page.getByRole("button", { name: /Display/ }).click();
    assert.equal(await reflection.inputValue(), DRAFT, "opening Display");
    await page.getByRole("button", { name: "Larger" }).click();
    assert.equal(await reflection.inputValue(), DRAFT, "Arabic size");
    await page.getByRole("button", { name: "Light" }).click();
    assert.equal(await reflection.inputValue(), DRAFT, "contrast theme");
    await page.getByRole("switch", { name: "Show transliteration" }).click();
    assert.equal(await reflection.inputValue(), DRAFT, "transliteration switch");
    await page.keyboard.press("Escape");
    await page.locator("#dp-settings").waitFor({ state: "detached" });
    assert.equal(await reflection.inputValue(), DRAFT, "closing Display with Escape");
    // Saving still keeps it on the device and clears the field, as before.
    await page.getByRole("button", { name: "Keep on this device" }).click();
    await page.getByText("Kept on this device.").waitFor();
    assert.ok((await page.evaluate(() => localStorage.getItem("dhikr-practice-v1"))).includes(DRAFT));
    assert.equal(await reflection.inputValue(), "");
    // A later visit to the meaning screen starts with an empty field.
    await page.getByRole("button", { name: "Back to counter" }).click();
    await page.getByRole("button", { name: "Finish" }).click();
    assert.equal(await page.getByLabel("One line to carry with you").inputValue(), "");
    assert.deepEqual(errors, []);
  });
});

test("a count in another tab does not wipe a reflection that is still being written", async () => {
  await withPage({}, async ({ page, context }) => {
    await finishWithDraft(page);
    const other = await context.newPage();
    await other.goto(srv.origin + "/practice");
    await other.locator(".dp-counter").click();
    // The storage event re-renders the first tab with the new count.
    await page.getByRole("heading", { name: /You said .* 2 times/ }).waitFor();
    assert.equal(await page.getByLabel("One line to carry with you").inputValue(), DRAFT);
  });
});
