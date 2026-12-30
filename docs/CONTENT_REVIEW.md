# Start Dhikr: content review checklist

**Status: awaiting a qualified reviewer.** Nothing in `web/practice/content.js` has
been signed off by a scholar. The product team (an engineering agent) assembled it
under these rules:

- **Arabic, transliteration, word glosses and short English meanings are reused
  verbatim** from the app's existing library (`web/src/data.jsx`). A test
  (`tests/content.test.js`) fails if any practice Arabic is not found there. No
  Arabic, grading, doctrine or answers were generated.
- **Citations were added by engineering** using sunnah.com numbering. Hadith text
  in the app is a short paraphrase, labelled as such, with a link to the full
  narration and its translation. No hadith translation is copied.
- **A transmitted count appears only where the cited narration gives one**, and
  it is shown separately from the person's own optional goal.
- **Differing narrations are named rather than merged.**
- Items marked `needs-review` are **hidden from the public** and visible only at
  `/practice?review=1`.

## Public defaults (shown to everyone)

| Item | Arabic source | Count shown as transmitted | Citations to confirm | Reviewer questions |
|---|---|---|---|---|
| SubhanAllah | data.jsx `subhanallah` | 33 after each obligatory prayer | Muslim 597; mentions Muslim 596 | Is the paraphrase of the virtue in Muslim 597 acceptable? Is the note on 33/33/34 framed correctly? |
| Alhamdulillah | data.jsx `alhamdulillah` | 33 after each obligatory prayer | Muslim 597; Muslim 223 ("fills the scale") | Same as above. |
| Allahu Akbar | data.jsx `allahu_akbar` | 33 after each obligatory prayer | Muslim 597; mentions Muslim 596 (34) | Same as above. |
| Astaghfirullah | data.jsx `astaghfirullah` | 3 on finishing the prayer | Muslim 591; Bukhari 6307 (context only) | Is it right to present "more than seventy times a day" as the Prophet's ﷺ own practice rather than a set number? |
| La hawla wa la quwwata illa billah | data.jsx `hawqala` | none | Bukhari 6409; Muslim 2704 | Confirm the numbering and the "treasure of Paradise" wording. |

## Flagged and excluded from public defaults

| Item | Why it's held back |
|---|---|
| La ilaha illallah (Tirmidhi 3383) | The app must not grade hadith. A reviewer should state the grading, or choose a different citation. |
| Salawat, short form | Muslim 408 gives the virtue of sending blessings but not this exact short wording. A reviewer should decide how to present it (for example alongside the fuller Ibrahimi form). |

## Prayer times, qibla and the 30-day path (`web/salah/`)

No Arabic, hadith or ruling was added. The path repeats the five public adhkar above,
six rounds, with a short note on attention each round. Please confirm:

| Item | Reviewer question |
|---|---|
| The six notes in `FOCUS` (`salah.js`) | Are they acceptable as advice on attention, with nothing implied as a transmitted practice? |
| "The fast begins at Fajr and ends at Maghrib" | Is the wording right as shown beside calculated times? |
| Suggested calculation method per region, and both Asr choices | Are the names and defaults fair? People can change them to match their mosque. |
| Hijri date (calculated Umm al-Qura, adjustable by up to 2 days) | Is "Your community's announcement decides the day" the right framing? |

Checked by engineering on 2026-12-30 against api.aladhan.com for 14 cities and 3 dates:
Fajr, sunrise, Maghrib and Isha within 1 minute in 11 cities on the two winter dates; London
Maghrib 3 minutes later, Dubai sunrise 3 minutes earlier; Asr up to 5 minutes later. Asr compared
separately with the sun's calculated position in 5 cities: within 2 minutes. In midsummer above
about 48 degrees latitude, Fajr and Isha differ by 49 to 74 minutes because the two services use
different high-latitude rules. That choice needs a reviewer before summer.

## Audio: not used, needs a decision

The existing clips in `web/audio/` are **not used by Start Dhikr**. The existing
signed-in app now omits both duplicate clips from its playback mapping until review.
Counting and Calm English remain available; the other legacy recordings are unchanged.

1. `alhamdulillah.mp3` and `allahu_akbar.mp3` are **byte-identical** (same
   SHA-256), so at least one is mislabelled.
2. The clips run 5 to 37 seconds. That is far longer than the single phrases shown,
   so they probably contain longer Hisn al-Muslim adhkar.
3. `audio/ATTRIBUTION.md` names Hamad Al-Duraim and an MIT-licensed dataset. The
   dataset's README does not name the reciter or document the recording rights.
   The MIT licence covers the dataset contributors' work and does not establish
   rights in a third party's recitation.

To enable audio for an item, set `audio: { src, reviewed: true }` in
`content.js`. Do that only after someone has listened to the clip, confirmed it
matches the on-screen words, and confirmed the recording rights in writing.

## Sign-off

| Reviewer | Qualification | Items approved | Date |
|---|---|---|---|
| | | | |
