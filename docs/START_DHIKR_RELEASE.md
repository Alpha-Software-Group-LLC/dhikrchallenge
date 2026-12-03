# Start Dhikr: release notes and evidence

Branch: `claude/dhikr-start-remembrance-3h1fo0`. Not merged, not deployed, and no
production Supabase calls were made.

## 1. The production build path, and how it is proven

**What main@53d90fc deploys:** `vercel.json` runs `npm run build`. Before this
branch, that ran `build.js`, which only unpacked `.release/web-dist.tar.gz` into
`dist/`. The source for that tarball existed only inside
`.release/production-tree.tar.gz` (`artifacts/dhikr-challenge-web`). That source
was a Vite project whose build copied `public/` and left `index.html` unchanged.
The repo's top-level `src/`, `styles.css`, `bootstrap.js` and `audio/` were an
older copy that did not ship. Editing them changed nothing in production.

**What this branch does:**

- `web/` is now the complete source of the site: the exact contents of the
  production artifact, extracted and committed.
- `build.js` copies `web/` to `dist/` and writes `dist/release.json` (the git
  revision and a SHA-256 for every file). It needs no install, network or
  bundler. Vercel's existing settings are unchanged (`npm run build` → `dist`).
- **Proof:** at commit `7518263`, `npm run verify:baseline` reports **25/25 files
  byte-identical** to `.release/web-dist.tar.gz`, and two builds are identical
  (`diff -r`).
- `npm run compare:artifact` lists every file that now differs from production.
  `tests/artifact.test.js` pins that list: 3 added (`practice/*`), 6 changed
  (`bootstrap.js`, `index.html`, `service-worker.js`, `src/app.jsx`,
  `src/components.jsx`, `src/landing.jsx`) and 0 removed.

**Not proven:** that the live Vercel project's Root Directory is the repo root.
`main` contains no `artifacts/` folder, so it must be, but I have no Vercel
access. A Vercel preview of this branch settles it.

## 2. What changed for people

- **Homepage:** *Start Dhikr* is the first and primary action. It is pre-rendered
  in `index.html`, so it appears before any script, CDN or Supabase response. The
  React homepage then renders the same entry without waiting for Supabase. A
  device with a stored session still waits briefly, so signed-in people don't see
  the public page flash.
- **Practice (`/practice`):** written in plain JavaScript (`web/practice/`) with no
  dependencies and no network requests.
  - Arabic is shown first, with *Context & source* one tap away.
  - A large counter guards against one tap registering twice. Undo is available,
    and reset asks for confirmation.
  - Transliteration and meaning are optional. Arabic size is adjustable, with
    Calm, Light and High contrast themes. It is silent by default.
  - Each count is written to `localStorage` before anything else happens. If
    storage is blocked, the page says plainly that progress is temporary.
  - It works after a reload, offline (service worker v3 caches the practice) and
    in another tab (the `storage` event keeps tabs in sync).
- **Ending:** "What did I just say?" shows the Arabic, a word-by-word table, the
  meaning, context and source. After that come an optional on-device reflection
  ("never uploaded"), *Begin again*, and a gentle *Continue the 30-day journey*,
  which opens the optional sign-up. There is no streak, score or reward language.
- **When Supabase is unreachable:** the homepage stays up. One calm note explains
  that accounts, the journey and Circles are unavailable. Before, the whole app
  showed an error.
- **When React/Babel CDNs are unreachable:** the pre-rendered entry stays and
  still opens the full practice. Before, the screen was replaced by an error.
- **Signed in:** the menu gains *Start Dhikr*. Today, Circles, Journey, Library,
  Ask and /platforms are unchanged (tested against production). Circles is
  untouched.
- **Content:** five public adhkar. Two more are flagged and hidden; see
  `docs/CONTENT_REVIEW.md`. Existing audio is not used by the practice: two clips
  are byte-identical and none matches its phrase.

## 3. Commands and results (this container, 2026-12-03)

| Command | Result |
|---|---|
| `npm run verify:baseline` at `7518263` | 25/25 identical, exit 0 |
| `npm run compare:artifact` (current) | +3 added, 6 changed, 0 removed: exactly the intended files |
| `npm test` (builds `dist/`, then runs 26 tests in Chromium) | **26 pass, 0 fail** |
| `node scripts/demo.js docs/start-dhikr-demo` | 7 screenshots and a `.webm` video; see `docs/start-dhikr-demo/README.md` |

Test coverage, all run against the **built `dist/`** served with Vercel's
rewrites:

- Fresh anonymous entry with Supabase blocked, and with every CDN blocked.
- Exact count across reload, undo and switching dhikr. Reset needs confirmation.
  One tap that fires twice counts once.
- Offline reload under the service worker.
- Storage unavailable.
- Optional audio, both a missing file and refused playback: off by default,
  nothing fetched until Listen, and counting and finishing still work.
- Meaning card and an on-device reflection, with no non-GET requests, no
  third-party requests, and no count or reflection text in any request.
- Keyboard only, including focus return.
- Touch on a 390×844 viewport: the counter is fully on screen and every control
  is at least 44×44 px.
- RTL `lang`/`dir`, 320 px width at 200% text with the largest Arabic size and
  no horizontal scroll.
- Display preferences persist.
- Return after a week with no pressure language.
- Reviewer mode.
- axe-core 4.14 (WCAG 2.0, 2.1 and 2.2 A/AA rules) on the practice in all
  three themes, the display panel and the meaning card.
- Signed-in Today, Circles, Journey, Library, Ask and /platforms text identical
  to the production artifact (fake session, fake Supabase answers).
- Signed-in menu → Start Dhikr.

**How the tests reach the CDNs:** this container cannot reach cdnjs or jsdelivr.
`scripts/fetch-test-vendor.sh` downloads the same pinned versions from npm
(react 18.2.0, react-dom 18.2.0, @babel/standalone 7.23.9). It also downloads
@supabase/supabase-js **2.120.0**, which is what the floating `@2` tag resolved
to today, and axe-core. The tests serve these files in place of the CDN URLs.
Production still loads from the CDNs, as before.

## 4. NOT RUN

- Any physical device: iPhone or iPad Safari, Android Chrome, desktop Safari or
  Firefox. Everything above ran in Chromium only, including the iPhone 13
  emulation.
- Real screen readers (VoiceOver, TalkBack, NVDA). Only the accessible names,
  roles and live region are checked, through Playwright and axe.
- A Vercel preview deployment, and anything on dhikrchallenge.com or real
  Supabase. The site isn't reachable from this container and no credentials
  were used.
- Real-device airplane mode, iOS storage eviction, and "Add to Home Screen".
- Google Fonts: blocked in the tests, so the screenshots use fallback fonts.
  Amiri loads in production.
- A qualified scholarly review of the content (`docs/CONTENT_REVIEW.md`).
- Listening to any audio clip, or verifying recording rights.
- ASG's cross-platform release skill: not installed in this environment.
- The opt-in qualitative study. Nothing was instrumented and no analytics were
  added.

## 5. Known limits and follow-ups

- The rest of the app still depends on CDN React, in-browser Babel and the
  floating `supabase-js@2` tag. That is unchanged and out of scope, but pinning
  supabase-js is a cheap safety fix.
- Reflections from Start Dhikr stay on the device. They are not merged into an
  account's reflections, by design, for this release.
- `.release/*.tar.gz` (17 MB) are kept as baseline evidence. They can be removed
  once a preview confirms the new build path.

## 6. Design pass (after the first production release)

The first release put a green Start Dhikr card on top of the old navy homepage,
which left two designs and two headlines. This pass:

- One palette for the whole site (deep ink, emerald, muted gold), set in
  `styles.css`, with the grid overlay removed. Signed-in pages pick it up with no
  change to their text (still tested against production).
- A new homepage (`src/landing.jsx` and `landing.css`, mirrored in the static
  pre-render) with one hero, three steps, one optional-account section and an
  honest platforms line.
- Removed the "human-recorded recitation" claim from the homepage, meta tags and
  manifest. The clips are unverified (see `CONTENT_REVIEW.md`).
- Fixed two bugs that were already live: the signed-in tab bar overflowed on
  phones, and the menu button covered Preferences.
