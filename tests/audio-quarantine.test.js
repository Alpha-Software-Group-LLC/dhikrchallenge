const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const vm = require("node:vm");
const { startServer, openPage, fakeSessionScript, fakeSupabaseRoutes, FAKE_SUPABASE, ROOT } = require("./helpers");

const pair = ["alhamdulillah", "allahu_akbar"];
const notice = "Arabic audio is pending verification. Calm English is available.";

test("byte-identical legacy recordings cannot be assigned to different signed-in phrases", () => {
  const source = fs.readFileSync(path.join(ROOT, "web/src/components.jsx"), "utf8");
  const raw = source.match(/const ARABIC_AUDIO=(\{[\s\S]*?\});/)[1];
  const mapping = vm.runInNewContext("(" + raw + ")");
  const digest = asset => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "web", asset))).digest("hex");
  assert.equal(digest("audio/alhamdulillah.mp3"), digest("audio/allahu_akbar.mp3"));
  for (const id of pair) assert.equal(mapping[id], undefined, id + " should stay disabled until reviewed");
  const hashes = Object.values(mapping).map(digest);
  assert.equal(new Set(hashes).size, hashes.length, "active phrases must not share identical clips");
});

test("phone: unverified audio does not play, English and counting stay usable", async () => {
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE });
  let t;
  try {
    t = await openPage({ origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes, contextOptions: { viewport: { width: 375, height: 667 } } });
    const { page } = t;
    await page.addInitScript(fakeSessionScript());
    await page.addInitScript(() => {
      // Jan 4 selects the two quarantined items; only fixture counts are written.
      const OriginalDate = Date, offset = Date.parse("2026-01-04T12:00:00Z") - Date.now();
      window.Date = class extends OriginalDate {
        constructor(...args) { super(...(args.length ? args : [OriginalDate.now() + offset])); }
        static now() { return OriginalDate.now() + offset; }
      };
      localStorage.setItem("dhikr-counter:2026-01-04:alhamdulillah", "32");
      localStorage.setItem("dhikr-counter:2026-01-04:allahu_akbar", "32");
      window.testAudioUrls = [];
      window.testSpeechTexts = [];
      window.Audio = class {
        constructor(url) { window.testAudioUrls.push(url); }
        play() { queueMicrotask(() => this.onended?.()); return Promise.resolve(); }
        pause() {}
      };
      window.speechSynthesis.speak = utterance => { window.testSpeechTexts.push(utterance.text); queueMicrotask(() => utterance.onend?.()); };
    });
    await page.goto(origin + "/");
    await page.getByText("Welcome back, Amina").waitFor({ timeout: 15000 });
    assert.equal(await page.getByText("Arabic audio pending verification", { exact: true }).count(), 1);
    const plays = page.getByRole("button", { name: "Play recitation", exact: true });
    const modes = page.getByLabel("Recitation language", { exact: true });
    assert.equal(await plays.count(), 2);
    for (let i = 0; i < 2; i++) {
      await modes.nth(i).selectOption("arabic");
      await plays.nth(i).click();
      await page.getByText(notice, { exact: true }).waitFor();
      await modes.nth(i).selectOption("both");
      await plays.nth(i).click();
      await modes.nth(i).selectOption("english");
      await plays.nth(i).click();
      await page.waitForFunction(n => window.testSpeechTexts.length >= n, i + 1);
    }
    assert.deepEqual(await page.evaluate(() => window.testAudioUrls), []);
    assert.deepEqual(await page.evaluate(() => window.testSpeechTexts), ["All praise is due to Allah", "Allah is the Greatest"]);
    // Existing counter completion must not be held by a missing audio file.
    for (let i = 0; i < 2; i++) {
      await page.getByRole("button", { name: "Begin Dhikr · 33×", exact: true }).nth(i).click();
      await page.getByLabel("Choose recitation language").selectOption(i === 0 ? "arabic" : "both");
      const count = page.getByRole("button", { name: i === 0 ? "Count Alhamdulillah" : "Count Allahu Akbar", exact: true });
      await count.click();
      await page.getByRole("heading", { name: "Carry one thing forward." }).waitFor({ timeout: 5000 });
      await page.getByRole("button", { name: "Not now" }).click();
    }
    assert.deepEqual(await page.evaluate(() => window.testAudioUrls), []);
    assert.deepEqual(t.errors, []);
  } finally {
    if (t) await t.browser.close();
    server.close();
  }
});

// Run the actual JSX component event handlers without real browser audio or
// user data. The browser fixture above separately covers rendered UI when
// Chromium is available. The test-only Babel bundle is fetched by npm test.
function componentHarness({ mode = "arabic", initialCount = 32 } = {}) {
  const babel = require("./.vendor/babel.min.js");
  const source = fs.readFileSync(path.join(ROOT, "web/src/components.jsx"), "utf8");
  const chunk = source.slice(source.indexOf("const arabicAudioCache"), source.indexOf("const todayStr"));
  const code = babel.transform(chunk, { presets: ["react"] }).code;
  const states = [], refs = [], played = [], spoken = [];
  let stateIndex = 0, refIndex = 0;
  const sandbox = {
    React: { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) },
    useState: init => {
      const i = stateIndex++;
      if (!(i in states)) states[i] = typeof init === "function" ? init() : init;
      return [states[i], value => { states[i] = typeof value === "function" ? value(states[i]) : value; }];
    },
    useRef: init => { const i = refIndex++; return refs[i] || (refs[i] = { current: init }); },
    useEffect: () => {},
    localStorage: {
      getItem: k => k === "dhikr-recitation-mode" ? mode : String(initialCount),
      setItem: () => {}, removeItem: () => {}
    },
    window: { speechSynthesis: { cancel: () => {}, getVoices: () => [], speak: u => { spoken.push(u.text); u.onend?.(); } } },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    Audio: class { constructor(url) { played.push(url); } play() { this.onended?.(); return Promise.resolve(); } pause() {} },
    navigator: {},
    setTimeout: fn => { fn(); return 1; },
    clearTimeout: () => {},
    ADHKAR: []
  };
  vm.createContext(sandbox);
  vm.runInContext(code + "\nthis.RecitationControls = RecitationControls; this.TasbihCounter = TasbihCounter;", sandbox);
  return {
    played, spoken,
    render: (name, props) => { stateIndex = 0; refIndex = 0; return sandbox[name](props); }
  };
}
function findElement(node, match) {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) {
    for (const item of node) { const matchNode = findElement(item, match); if (matchNode) return matchNode; }
    return undefined;
  }
  if (match(node)) return node;
  for (const item of node.children || []) { const matchNode = findElement(item, match); if (matchNode) return matchNode; }
}

test("signed-in component handlers reject both suspect clips and preserve English and completion", async () => {
  for (const id of pair) {
    const dhikr = { id, transliteration: id, arabic: "fixture text", meaning: "fixture meaning", target: 33 };
    for (const mode of ["arabic", "both"]) {
      const h = componentHarness({ mode });
      let tree = h.render("RecitationControls", { dhikr });
      const play = findElement(tree, n => n.props?.["aria-label"] === "Play recitation");
      await play.props.onClick({ stopPropagation() {} });
      tree = h.render("RecitationControls", { dhikr });
      assert.equal(findElement(tree, n => n.props?.role === "status").children[0], notice);
      assert.deepEqual(h.played, []);
      assert.deepEqual(h.spoken, []);
    }
    const english = componentHarness({ mode: "english" });
    const control = english.render("RecitationControls", { dhikr });
    await findElement(control, n => n.props?.["aria-label"] === "Play recitation").props.onClick({ stopPropagation() {} });
    assert.deepEqual(english.spoken, ["fixture meaning"]);
    assert.deepEqual(english.played, []);
    for (const mode of ["arabic", "both"]) {
      let completed = 0;
      const h = componentHarness({ mode });
      const props = { dhikr, onComplete: item => { assert.equal(item.id, id); completed++; }, onClose: () => {} };
      let tree = h.render("TasbihCounter", props);
      findElement(tree, n => n.props?.["aria-label"] === "Choose recitation language").props.onChange({ target: { value: mode } });
      tree = h.render("TasbihCounter", props);
      findElement(tree, n => n.props?.["aria-label"] === "Count " + dhikr.transliteration).props.onClick();
      assert.equal(completed, 1, "unavailable audio must not hold the final count");
      assert.deepEqual(h.played, []);
      assert.deepEqual(h.spoken, []);
    }
  }
});
