// Optional "Support the app" page, behind a feature flag that is OFF by default.
//
// Served by Vercel at /api/supporter. While the flag is off (the default), or
// while no valid Stripe link is configured, this returns 404 and renders
// nothing, so the supporter tier is not live. See docs/supporter-tier.md.
//
// Environment (all optional; see .env.example):
//   SUPPORTER_TIER_ENABLED                 exactly "true" to switch the page on
//   SUPPORTER_PAYMENT_LINK_ONE_TIME_URL    Stripe Payment Link for a one-time gift
//   SUPPORTER_PAYMENT_LINK_MONTHLY_URL     Stripe Payment Link for a monthly plan
//   SUPPORTER_MANAGE_URL                   Stripe customer portal login link (cancel anytime)
//
// Only Stripe-hosted https URLs are accepted. The page loads no scripts, sets
// no cookies and does no tracking; payment happens entirely on Stripe.

const STRIPE_HOSTS = new Set(["buy.stripe.com", "checkout.stripe.com", "billing.stripe.com"]);

function stripeUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !STRIPE_HOSTS.has(url.hostname) || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function supporterConfig(env = process.env) {
  const enabled = env.SUPPORTER_TIER_ENABLED === "true";
  const oneTime = stripeUrl(env.SUPPORTER_PAYMENT_LINK_ONE_TIME_URL);
  const monthly = stripeUrl(env.SUPPORTER_PAYMENT_LINK_MONTHLY_URL);
  const manage = stripeUrl(env.SUPPORTER_MANAGE_URL);
  // Fail closed: the flag alone is not enough, there must be somewhere to pay.
  const live = enabled && Boolean(oneTime || monthly);
  return { live, oneTime, monthly, manage };
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function link(href, label, kind) {
  const cls = kind === "primary" ? "btn primary" : kind === "button" ? "btn" : "";
  return `<a${cls ? ` class="${cls}"` : ""} href="${escapeHtml(href)}" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

function renderPage({ oneTime, monthly, manage }) {
  const buttons = [
    oneTime && link(oneTime, "Give once", "primary"),
    monthly && link(monthly, "Support monthly", oneTime ? "button" : "primary"),
  ].filter(Boolean).join("\n        ");
  const manageNote = monthly
    ? manage
      ? `<p class="small">Monthly support can be cancelled at any time, without needing to contact us: ${link(manage, "manage or cancel")}.</p>`
      : `<p class="small">Monthly support can be cancelled at any time from the link in your Stripe receipt, without needing to contact us.</p>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Support the app · Dhikr Challenge</title>
<meta name="description" content="Dhikr Challenge is free. If it benefits you, you can choose to help cover its costs.">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
  :root{--bg:#0b1613;--surface:#12211d;--border:rgba(239,232,212,.14);--text:#f3efe2;--text2:#c9cfc6;--text3:#97a69e;--amber:#cfae67;--green:#3fae86}
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg);color:var(--text);font:16px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif;padding:48px 16px}
  main{max-width:560px;margin:0 auto}
  h1{font:600 2rem/1.2 Georgia,serif;margin-bottom:16px}
  h2{font-size:1rem;margin:28px 0 8px;color:var(--amber)}
  p,li{color:var(--text2);margin-bottom:12px}
  ul{padding-left:20px}
  .card h2{margin-top:0}
  .card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:20px;margin:24px 0}
  .actions{display:flex;flex-wrap:wrap;gap:12px;margin:8px 0 4px}
  .btn{display:inline-block;padding:12px 20px;border-radius:999px;border:1px solid var(--border);color:var(--text);text-decoration:none}
  .btn.primary{background:var(--green);border-color:var(--green);color:#06120e;font-weight:600}
  .btn:focus-visible{outline:2px solid var(--amber);outline-offset:3px}
  .small{font-size:.9rem;color:var(--text3)}
  a{color:var(--amber)}
</style>
</head>
<body>
<main>
  <h1>Support the app</h1>
  <p>Dhikr Challenge is free, and it stays free. Every dhikr, reminder, reflection, circle and library entry is available to everyone, whether or not they ever pay.</p>
  <p>If the app benefits you and you would like to help cover hosting and development, you can choose to support it. It is entirely optional, and nothing changes in the app if you don't.</p>

  <section class="card" aria-labelledby="give">
    <h2 id="give">How to support</h2>
    <p>The amount is shown clearly on Stripe's secure checkout before you pay. There is no account upgrade, no badge, no ranking and no reminder to give again.</p>
    <div class="actions">
        ${buttons}
    </div>
    ${manageNote}
  </section>

  <h2>Please know</h2>
  <ul>
    <li>This is a payment to Alpha Software Group, the company that builds the app. It is not a registered charity, and it is not zakat or sadaqah collected on anyone's behalf.</li>
    <li>We make no claim about reward for supporting. Your worship in the app is the same either way.</li>
    <li>Payment is handled by Stripe. We never see your card details, and this page uses no tracking.</li>
    <li>For a refund or any question about a payment, reply to your Stripe receipt email.</li>
  </ul>
  <p class="small"><a href="/">Back to Dhikr Challenge</a></p>
</main>
</body>
</html>
`;
}

module.exports = function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    return response.status(405).send("Method not allowed");
  }
  const config = supporterConfig();
  if (!config.live) {
    response.setHeader("X-Robots-Tag", "noindex");
    return response.status(404).send("Not found");
  }
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  // No scripts at all; links leave for Stripe, styles are inline.
  response.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  response.setHeader("Referrer-Policy", "no-referrer");
  return response.status(200).send(renderPage(config));
};

module.exports.supporterConfig = supporterConfig;
module.exports.renderPage = renderPage;
module.exports.stripeUrl = stripeUrl;
