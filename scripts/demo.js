// Records the Start Dhikr browser demo against the built dist/ (Supabase blocked).
//   node build.js && node scripts/demo.js docs/start-dhikr-demo
const path = require("path");
const fs = require("fs");
const { devices } = require("playwright");
const { startServer, openPage } = require("../tests/helpers");

(async () => {
  const out = path.resolve(process.argv[2] || "docs/start-dhikr-demo");
  fs.mkdirSync(out, { recursive: true });
  const { server, origin } = await startServer();
  const t = await openPage({ origin, blockSupabase: true, contextOptions: { ...devices["iPhone 13"], recordVideo: { dir: out, size: { width: 390, height: 844 } } } });
  const { page } = t;
  const shot = (name) => page.screenshot({ path: path.join(out, name) });
  const pause = (ms) => page.waitForTimeout(ms);
  await page.goto(origin + "/");
  await page.getByText("Start Dhikr works fully on this device").waitFor();
  await pause(600); await shot("1-homepage.png");
  await page.locator("#root [data-start-dhikr]").first().tap();
  for (let i = 0; i < 5; i++) { await page.locator(".dp-counter").tap(); await pause(250); }
  await shot("2-practice.png");
  await page.getByRole("button", { name: /Context & source/ }).tap();
  await pause(400); await page.locator("#dp-details").scrollIntoViewIfNeeded(); await shot("3-context-and-source.png");
  await page.reload(); await page.locator(".dp-counter").waitFor(); await pause(500);
  await shot("4-after-reload-count-kept.png");
  await page.getByRole("button", { name: "Finish" }).tap(); await pause(500);
  await shot("5-what-did-i-just-say.png");
  await page.getByLabel("One line to carry with you").fill("Glory belongs to Allah, not to my plans.");
  await page.getByRole("button", { name: "Keep on this device" }).tap(); await pause(500);
  await page.locator(".dp-next").scrollIntoViewIfNeeded(); await shot("6-reflection-and-next.png");
  await page.getByRole("button", { name: "Back to counter" }).tap();
  await page.getByRole("button", { name: /Display/ }).tap();
  await page.getByRole("button", { name: "Light" }).tap(); await pause(300);
  await shot("7-display-light.png");
  const count = await page.locator(".dp-count").innerText();
  const release = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../dist/release.json"), "utf8"));
  const video = await page.video().path();
  await t.context.close(); await t.browser.close(); server.close();
  fs.renameSync(video, path.join(out, "start-dhikr-demo.webm"));
  fs.writeFileSync(path.join(out, "README.md"), `# Start Dhikr browser demo\n\nRecorded ${new Date().toISOString()} with Playwright Chromium emulating an iPhone 13 (not a physical device),\nagainst the built \`dist/\` from revision \`${release.revision}\`, with the Supabase library and API blocked.\n\nSteps: homepage → Start Dhikr → 5 taps → Context & source → page reload (count still ${count}) → Finish →\n“What did I just say?” → private reflection kept on device → Display: Light theme.\n\nRegenerate: \`node build.js && node scripts/demo.js docs/start-dhikr-demo\`\n`);
  console.log("demo written to", out, "revision", release.revision, "final count", count);
})();
