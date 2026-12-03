// Content invariants for the curated Start Dhikr items (no browser needed).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "web/practice/content.js"), "utf8"), sandbox);
const content = sandbox.window.DHIKR_PRACTICE_CONTENT;

// Pull the existing library's Arabic so we can prove nothing new was written.
const dataSource = fs.readFileSync(path.join(root, "web/src/data.jsx"), "utf8");
const libraryArabic = new Set([...dataSource.matchAll(/arabic:"([^"]+)"/g)].map((m) => m[1]));

test("every item is complete and cites a checkable source", () => {
  assert.ok(content.items.length >= 3);
  for (const item of content.items) {
    for (const key of ["id", "title", "arabic", "transliteration", "meaning", "context"]) assert.ok(item[key], `${item.id} needs ${key}`);
    assert.equal(item.lang, "ar", `${item.id} lang`);
    assert.equal(item.dir, "rtl", `${item.id} dir`);
    assert.ok(Array.isArray(item.sources) && item.sources.length, `${item.id} sources`);
    for (const source of item.sources) assert.match(source.url, /^https:\/\/sunnah\.com\/[a-z]+:\d+$/, `${item.id} source url`);
    assert.ok(["default", "needs-review"].includes(item.status), `${item.id} status`);
    if (item.status === "needs-review") assert.ok(item.reviewReason, `${item.id} must say why it needs review`);
  }
});

test("Arabic is reused verbatim from the existing reviewed library, never generated", () => {
  for (const item of content.items) assert.ok(libraryArabic.has(item.arabic), `${item.id} Arabic is not in web/src/data.jsx`);
});

test("a transmitted count is only shown with the narration that gives it", () => {
  for (const item of content.items) {
    if (!item.transmittedCount) continue;
    const labels = item.sources.map((s) => s.label);
    assert.ok(labels.includes(item.transmittedCount.source), `${item.id}: count source must be listed in sources`);
    assert.ok(Number.isInteger(item.transmittedCount.count) && item.transmittedCount.count > 0);
    assert.ok(item.transmittedCount.when, `${item.id}: count needs its context`);
  }
});

test("virtue text is attributed and makes no calculated reward promises", () => {
  for (const item of content.items) {
    if (!item.virtue) continue;
    assert.ok(item.virtue.source, `${item.id} virtue source`);
    assert.doesNotMatch(item.virtue.text, /\b(points?|xp|score|guarantee[ds]?|equals?|worth)\b/i, `${item.id} virtue wording`);
  }
});

test("public defaults exclude flagged items and use no unreviewed audio", () => {
  const defaults = content.items.filter((i) => i.status === "default");
  assert.ok(defaults.length >= 3);
  assert.ok(content.items.some((i) => i.status === "needs-review"), "the review flag is exercised");
  for (const item of content.items) assert.ok(!item.audio || item.audio.reviewed !== true, `${item.id} audio must not be enabled before review`);
});
