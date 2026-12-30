// The built artifact: what changed against production, and that it is served
// correctly from its entry point.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { startServer, ROOT, DIST } = require("./helpers");

test("dist differs from the production artifact only in the intended files", () => {
  const report = JSON.parse(execFileSync("node", [path.join(ROOT, "scripts/compare-artifact.js"), DIST]).toString());
  assert.deepEqual(report.removed, []);
  const quran = ["index", ...Array.from({ length: 114 }, (_, i) => String(i + 1).padStart(3, "0"))].map((n) => `quran/v1/${n}.json`);
  assert.deepEqual(report.added, [...["alhamdulillah", "allahu_akbar", "astaghfirullah", "hawqala", "subhanallah"].map((n) => `audio/meaning/${n}.mp3`), "companion/companion.css", "companion/companion.js", "companion/content.js", "companion/player.js", "companion/tabs.js", "landing.css", "practice/content.js", "practice/practice.css", "practice/practice.js", ...quran.sort(), "salah/cities.js", "salah/salah.css", "salah/salah.js", "vendor/adhan-4.4.6.umd.min.js", "vendor/adhan-LICENSE.txt"]);
  assert.deepEqual(report.changed, ["bootstrap.js", "index.html", "manifest.webmanifest", "offline.html", "service-worker.js", "src/app.jsx", "src/auth.jsx", "src/components.jsx", "src/landing.jsx", "src/platforms.jsx", "styles.css"]);

});

test("release.json records the revision and a hash for every shipped file", () => {
  const release = JSON.parse(fs.readFileSync(path.join(DIST, "release.json"), "utf8"));
  assert.match(release.revision, /^([0-9a-f]{40}(\+uncommitted)?|unknown)$/);
  assert.ok(release.files["index.html"] && release.files["practice/practice.js", "salah/cities.js", "salah/salah.css", "salah/salah.js", "vendor/adhan-4.4.6.umd.min.js", "vendor/adhan-LICENSE.txt"]);
});

test("the entry point serves Start Dhikr markup and its scripts", async () => {
  const { server, origin } = await startServer();
  try {
    for (const route of ["/", "/challenge", "/practice", "/platforms", "/prayer", "/path", "/quran", "/sunnah", "/zakat"]) {
      const html = await (await fetch(origin + route)).text();
      assert.match(html, /data-start-dhikr/, route);
      assert.match(html, /src="\/practice\/practice\.js"/, route);
    }
    for (const asset of ["/practice/practice.js", "/practice/content.js", "/practice/practice.css", "/service-worker.js"]) {
      assert.equal((await fetch(origin + asset)).status, 200, asset);
    }
    const sw = await (await fetch(origin + "/service-worker.js")).text();
    for (const asset of ["/practice/practice.js", "/practice/content.js", "/practice/practice.css"]) assert.ok(sw.includes(`"${asset}"`), `service worker caches ${asset}`);
  } finally {
    server.close();
  }
});
