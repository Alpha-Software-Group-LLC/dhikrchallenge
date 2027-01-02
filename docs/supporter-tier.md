# Optional supporter tier — proposal

Status: **built behind a feature flag, OFF**. Nothing is live until founders
choose a price option, create Stripe Payment Links, and set the env vars below
in Vercel. This document is a proposal; every price and perk below is a choice
for the founders, not a decision already made.

## 1. The offer

> Dhikr Challenge is free, and it stays free. If it benefits you, you can
> choose to help cover hosting and development.

- **What people pay for:** keeping the app running and improving. Nothing else.
- **What they get:** a thank-you on Stripe's receipt. No badge, rank, visible
  status, or extra feature in worship.
- **What never changes:** every dhikr, reminder, reflection, circle, library
  entry, Ask answer and audio recitation stays free for everyone, forever.
- **Who receives it:** Alpha Software Group (a company). The page says plainly
  that this is not a registered charity and not zakat or sadaqah collected on
  anyone's behalf, and makes no claim about religious reward.

### Possible perks (founders' call; default is **none**)

If perks are wanted later, they must be cosmetic or convenience only, private
to the supporter, and never shown to others:

| Perk idea | Type | Ethics notes |
|---|---|---|
| Extra colour themes for the counter | Cosmetic | OK. Must not change any count, content or audio. |
| Export of one's own reflections (PDF) | Convenience | Borderline: export of a user's *own* data should arguably be free. Recommend keeping free. |
| Early look at new themes | Cosmetic | OK if it never includes new worship content. |
| Supporter badge in Circles | Status | **Rejected**: creates visible status in a worship space (see product guardrails). |
| Extra dhikr, duas, Ask answers, audio | Worship | **Rejected**: worship is never paywalled. |

Recommendation: launch with **no perks**. It is the simplest, the most
obviously ethical, and it avoids building and supporting a second app state.

## 2. Price options (proposals — founders choose one)

All amounts are placeholders to discuss; confirm currency, tax and fees with
Stripe before launch.

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. One-time, pay-what-you-want** (recommended) | Single Payment Link, "customer chooses amount", suggested $5, minimum $1 | Lowest pressure; no renewal to forget; simplest to run | Unpredictable revenue |
| **B. A + optional monthly** | A, plus a monthly Payment Link at e.g. $3/month, cancel anytime via the Stripe customer portal | Some recurring revenue for hosting | Subscriptions need clear cancel flow, renewal emails, dunning settings |
| **C. Three fixed one-time amounts** | e.g. $5 / $10 / $25 links | Easy decision for people | Feels more like a "tier ladder"; more links to maintain |
| **D. Annual only** | e.g. $25/year | One renewal a year | Larger single charge; renewal surprise risk |

Whatever is chosen, in Stripe:

- Turn **off** buy-now-pay-later methods (Klarna, Afterpay, Affirm) on the
  Payment Link: they are credit products and conflict with avoiding riba.
- No trial-then-charge, no auto-upgrade, no pre-ticked "add extra" boxes.
- Use a plain product name such as "Support Dhikr Challenge".
- For a monthly option, enable the customer portal so people can cancel without
  contacting anyone, and set `SUPPORTER_MANAGE_URL` to its login link.

## 3. Ethics checklist

Each item must be true before the flag is switched on. Items marked ✅ are
enforced by `api/supporter.js` or `tests/supporter.test.js`.

**Islamic ethics**
- [x] ✅ Nothing in worship is behind a payment (the static app is unchanged;
      the test checks the shipped site does not reference the supporter page).
- [x] ✅ No claim of reward, barakah or Jannah for paying; no "sadaqah jariyah" framing.
- [x] ✅ Clear that this is a payment to a company, not charity, zakat or sadaqah.
- [x] ✅ Clear price before payment (gharar): Stripe shows the amount; the page
      only links to Stripe-hosted checkout.
- [ ] No interest-bearing or credit payment methods (riba): disable BNPL in
      Stripe — **a manual Stripe setting, not testable here**.
- [ ] Founders (ideally with a trusted scholar's review) are content the wording
      is appropriate. The page text lives in `api/supporter.js`.

**No gambling-like mechanics**
- [x] ✅ No raffles, spins, mystery rewards, random perks, or "lucky" wording (tested).

**No pressure or guilt**
- [x] ✅ No streak wording, countdowns, scarcity, "last chance" or "don't miss" (tested).
- [x] No reminders to give again; no prompts inside practice, after completing
      dhikr, or in notifications. (There is currently no in-app entry point at all.)
- [x] ✅ Monthly support always shows how to cancel (tested).

**No dark patterns**
- [x] ✅ Off by default; fails closed if the flag is on but no valid link exists.
- [x] ✅ Only `https://buy.stripe.com`, `checkout.stripe.com`, `billing.stripe.com` links accepted.
- [x] ✅ No scripts, tracking pixels, cookies or forms on the page (CSP `default-src 'none'`, tested).
- [x] ✅ Supporters get no visible status; non-supporters see nothing different.
- [ ] Refund wording agreed (the page says "reply to your Stripe receipt email").

## 4. How it is built

| Piece | Where |
|---|---|
| Page + flag | `api/supporter.js` (Vercel function, served at `/api/supporter`) |
| Env placeholders | `.env.example` |
| Tests | `tests/supporter.test.js` |

Environment variables (Vercel → Project → Settings → Environment Variables):

| Variable | Default | Meaning |
|---|---|---|
| `SUPPORTER_TIER_ENABLED` | unset / `false` | Must be exactly `true` to serve the page |
| `SUPPORTER_PAYMENT_LINK_ONE_TIME_URL` | empty | Stripe Payment Link (one-time) |
| `SUPPORTER_PAYMENT_LINK_MONTHLY_URL` | empty | Stripe Payment Link (monthly) |
| `SUPPORTER_MANAGE_URL` | empty | Stripe customer portal login link |

While the flag is off, or no valid link is set, `/api/supporter` returns 404
with `noindex`. The static site in `web/` is untouched, so `npm run
verify:baseline` and the artifact test still describe the same shipped files.

Not built (deliberately, pending founder decisions):
- A friendlier URL such as `/support` (needs a rewrite in `vercel.json`).
- Any link to the page from the app or homepage. Suggested placement if wanted:
  a single quiet "Support the app" link in the site footer or About/Settings —
  never in Start Dhikr, practice, completion screens, Circles or notifications.
- Webhooks, accounts linking, or storing supporter status in Supabase. Not
  needed while there are no perks; Stripe holds the payment records.

### Switching it on (founders only)
1. Pick a price option; create the Payment Link(s) in Stripe test mode, BNPL off.
2. Set the env vars on a **Preview** deployment first; check `/api/supporter`.
3. Complete the unchecked checklist items above.
4. Repeat with live-mode links in Production. To switch off, set
   `SUPPORTER_TIER_ENABLED=false` (takes effect on the next deployment).

## 5. How it is measured

No analytics scripts are added. Measure from Stripe and server logs only:

| Metric | Source | Why |
|---|---|---|
| Number of supporters, revenue per month | Stripe dashboard | Does it cover costs? Target to set: e.g. hosting + domain cost per month |
| Share of costs covered | Stripe revenue ÷ monthly hosting/tools spend | The honest success measure |
| Refund and dispute rate | Stripe | Signals confusion or regret; investigate if > 2% |
| Monthly cancellations within 30 days | Stripe | Signals surprise or pressure |
| Page views of `/api/supporter` | Vercel function logs (request counts only) | Conversion estimate without tracking users |
| Complaints / feedback mentioning payment | Support inbox | Ethics guardrail: any "felt pressured" report triggers a review |

**Guardrail metrics (must not move):** daily practice sessions and circle
participation should be unchanged after launch. If they drop, or feedback
reports pressure, switch the flag off and review.

Review after 90 days: keep, adjust the option, or switch off.

## 6. Decisions for founders

1. Which price option (A–D), the amounts, and currency.
2. Perks: none (recommended) or which cosmetic ones.
3. Refund policy wording.
4. Final page wording, ideally reviewed by someone with Islamic-finance knowledge.
5. Whether to add a `/support` URL and where (if anywhere) to link to it.
6. Who owns the Stripe account, receipts and support inbox.
7. The cost-coverage target used to judge success at the 90-day review.
