// The sign-in screen must announce its errors, not only show them.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, openPage, fakeSupabaseRoutes, FAKE_SUPABASE } = require("./helpers");

// Like the shared fake project, but a password sign-in is refused the way Supabase refuses it.
async function refuseSignIn(route) {
  if (new URL(route.request().url()).pathname === "/auth/v1/token") {
    return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }) });
  }
  return fakeSupabaseRoutes(route);
}

test("sign-in errors are announced as alerts, not only shown (WCAG 4.1.3)", async () => {
  const { server, origin } = await startServer({ apiConfig: FAKE_SUPABASE });
  const { browser, page, errors } = await openPage({ origin, blockSupabase: false, supabaseRoutes: refuseSignIn });
  const alert = (text) => page.getByRole("alert").filter({ hasText: text });
  try {
    await page.goto(origin + "/");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const submit = page.getByRole("button", { name: "Sign In →" });
    await submit.click();
    await page.getByText("Please enter your email and password.").waitFor();
    assert.equal(await alert("Please enter your email and password.").count(), 1, "empty form error is an alert");
    await page.getByPlaceholder("Email").fill("reader@example.test");
    await page.getByPlaceholder("Password").fill("short");
    await submit.click();
    await alert("Password must be at least 8 characters.").waitFor({ timeout: 3000 });
    // A refusal from the account service uses the same alert.
    await page.getByPlaceholder("Password").fill("long enough password");
    await submit.click();
    await alert("Invalid login credentials").waitFor({ timeout: 5000 });
    assert.equal(await page.getByRole("alert").count(), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
});
