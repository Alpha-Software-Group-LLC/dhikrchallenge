// Optional supporter tier (api/supporter.js, docs/supporter-tier.md): off by
// default, fails closed, and the page itself stays within the ethics checklist.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { ROOT, DIST } = require("./helpers");
const handler = require("../api/supporter");
const { supporterConfig, stripeUrl } = handler;

const ONE_TIME = "https://buy.stripe.com/test_placeholder_once";
const MONTHLY = "https://buy.stripe.com/test_placeholder_monthly";
const MANAGE = "https://billing.stripe.com/p/login/test_placeholder";
const KEYS = ["SUPPORTER_TIER_ENABLED", "SUPPORTER_PAYMENT_LINK_ONE_TIME_URL", "SUPPORTER_PAYMENT_LINK_MONTHLY_URL", "SUPPORTER_MANAGE_URL"];

// Run the Vercel handler with a given environment and capture the response.
function call(env, method = "GET") {
  const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  const res = { statusCode: 200, headers: {}, body: undefined };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.status = (code) => { res.statusCode = code; return res; };
  res.send = (body) => { res.body = body; return res; };
  try {
    handler({ method }, res);
  } finally {
    for (const k of KEYS) saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]);
  }
  return res;
}

test("off by default: no environment means 404 and no page", () => {
  const res = call({});
  assert.equal(res.statusCode, 404);
  assert.doesNotMatch(res.body, /Support the app|stripe/i);
  assert.equal(res.headers["x-robots-tag"], "noindex");
});

test("flag off keeps the page off even when links are configured", () => {
  for (const flag of [undefined, "", "false", "0", "TRUE", "yes", "1", " true"]) {
    const env = { SUPPORTER_PAYMENT_LINK_ONE_TIME_URL: ONE_TIME, SUPPORTER_PAYMENT_LINK_MONTHLY_URL: MONTHLY };
    if (flag !== undefined) env.SUPPORTER_TIER_ENABLED = flag;
    const res = call(env);
    assert.equal(res.statusCode, 404, `flag=${JSON.stringify(flag)}`);
    assert.doesNotMatch(res.body, /buy\.stripe\.com/);
  }
});

test("flag on without a valid payment link fails closed", () => {
  assert.equal(call({ SUPPORTER_TIER_ENABLED: "true" }).statusCode, 404);
  for (const bad of ["http://buy.stripe.com/x", "https://evil.example/buy.stripe.com", "https://buy.stripe.com.evil.example/x", "javascript:alert(1)", "https://user:pw@buy.stripe.com/x", "not a url"]) {
    assert.equal(call({ SUPPORTER_TIER_ENABLED: "true", SUPPORTER_PAYMENT_LINK_ONE_TIME_URL: bad }).statusCode, 404, bad);
  }
});

test("only Stripe-hosted https links are accepted", () => {
  assert.equal(stripeUrl(ONE_TIME), ONE_TIME);
  assert.equal(stripeUrl("https://checkout.stripe.com/c/pay/cs_test"), "https://checkout.stripe.com/c/pay/cs_test");
  assert.equal(stripeUrl(MANAGE), MANAGE);
  assert.equal(stripeUrl("https://stripe.com/x"), null);
  assert.equal(stripeUrl(undefined), null);
  assert.deepEqual(supporterConfig({}), { live: false, oneTime: null, monthly: null, manage: null });
});

test("flag on with links renders the page with exactly the configured links", () => {
  const res = call({ SUPPORTER_TIER_ENABLED: "true", SUPPORTER_PAYMENT_LINK_ONE_TIME_URL: ONE_TIME, SUPPORTER_PAYMENT_LINK_MONTHLY_URL: MONTHLY, SUPPORTER_MANAGE_URL: MANAGE });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers["content-type"], /text\/html/);
  assert.equal(res.headers["cache-control"], "no-store");
  assert.match(res.headers["content-security-policy"], /default-src 'none'/);
  assert.match(res.body, /<h1>Support the app<\/h1>/);
  const hrefs = [...res.body.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => h.startsWith("https://"));
  assert.deepEqual(hrefs.sort(), [MANAGE, ONE_TIME, MONTHLY].sort());
  assert.doesNotMatch(res.body, /<script|<iframe|<form|<img/i, "no scripts, embeds, forms or tracking pixels");
});

test("a single one-time link renders without monthly or cancel copy", () => {
  const res = call({ SUPPORTER_TIER_ENABLED: "true", SUPPORTER_PAYMENT_LINK_ONE_TIME_URL: ONE_TIME });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Give once/);
  assert.doesNotMatch(res.body, /Support monthly|cancel/i);
});

test("monthly support always tells people how to cancel", () => {
  const res = call({ SUPPORTER_TIER_ENABLED: "true", SUPPORTER_PAYMENT_LINK_MONTHLY_URL: MONTHLY });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /cancelled at any time/);
});

test("only GET and HEAD are served", () => {
  const res = call({ SUPPORTER_TIER_ENABLED: "true", SUPPORTER_PAYMENT_LINK_ONE_TIME_URL: ONE_TIME }, "POST");
  assert.equal(res.statusCode, 405);
});

test("the page copy stays within the ethics checklist", () => {
  const html = call({ SUPPORTER_TIER_ENABLED: "true", SUPPORTER_PAYMENT_LINK_ONE_TIME_URL: ONE_TIME, SUPPORTER_PAYMENT_LINK_MONTHLY_URL: MONTHLY }).body;
  const text = html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, " ").toLowerCase();
  // Pressure, scarcity, gamification, paywall and religious-reward framing.
  for (const banned of ["streak", "unlock", "premium", "exclusive", "limited time", "only today", "hurry", "don't miss", "last chance", "leaderboard", "level up", "jackpot", "lucky", "spin", "raffle", "earn reward", "ajr", "jannah", "barakah", "jariyah", "pay later", "klarna", "afterpay"]) {
    assert.ok(!text.includes(banned), `page must not say "${banned}"`);
  }
  // It must say plainly that the app stays free and that this is not charity or zakat.
  assert.match(text, /free, and it stays free/);
  assert.match(text, /entirely optional/);
  assert.match(text, /not a registered charity/);
  assert.match(text, /not zakat or sadaqah/);
});

test("the shipped static site does not link to or contain the supporter page", () => {
  const files = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(html|js|jsx|css|webmanifest|json)$/.test(e.name)) files.push(full);
    }
  })(DIST);
  assert.ok(files.length > 0, "dist/ is built");
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    assert.ok(!/api\/supporter|buy\.stripe\.com|Support the app/.test(src), `${path.relative(ROOT, f)} must not reference the supporter tier`);
  }
});

test(".env.example ships the flag off and payment links empty", () => {
  const env = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
  assert.match(env, /^SUPPORTER_TIER_ENABLED=false$/m);
  for (const k of ["SUPPORTER_PAYMENT_LINK_ONE_TIME_URL", "SUPPORTER_PAYMENT_LINK_MONTHLY_URL", "SUPPORTER_MANAGE_URL"]) {
    assert.match(env, new RegExp(`^${k}=$`, "m"), `${k} is an empty placeholder`);
  }
});
