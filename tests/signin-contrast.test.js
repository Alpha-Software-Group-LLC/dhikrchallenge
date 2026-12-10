// Contrast on the sign-in / create-account screen behind "Sign in" and "Continue your journey".
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { startServer, openPage, fakeSupabaseRoutes, FAKE_SUPABASE } = require("./helpers");

test("sign-in and create-account screens pass axe WCAG 2.2 A/AA, including color contrast", async () => {
  const axeSource = fs.readFileSync(path.join(__dirname, ".vendor/axe.min.js"), "utf8");
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE });
  const t = await openPage({ origin, blockSupabase: false, supabaseRoutes: fakeSupabaseRoutes, contextOptions: { viewport: { width: 375, height: 667 } } });
  try {
    const { page } = t;
    const scan = async (label) => {
      // Let the entrance animation finish so contrast is measured on the settled screen.
      await page.waitForTimeout(900);
      if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
      const violations = result.violations.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => (n.any[0] || n.all[0] || n.none[0] || {}).message || n.target.join(" ")).join(" | ")}`);
      assert.deepEqual(violations, [], violations.join("\n"));
    };
    await page.goto(origin + "/");
    await page.locator(".lp-header").getByRole("button", { name: "Sign in" }).click();
    await page.getByText("Sign in to continue your remembrance").waitFor({ timeout: 15000 });
    await scan("sign in");
    await page.getByRole("button", { name: "Create Account" }).click();
    await page.getByText("Create an account to begin your journey").waitFor();
    await scan("create account");
    await page.getByRole("button", { name: "Begin the Journey" }).click();
    await page.getByText("Please enter your email and password.").waitFor();
    await scan("create account with an error");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.browser.close();
    server.close();
  }
});
