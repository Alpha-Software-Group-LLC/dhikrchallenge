/*
 * Start Dhikr — curated practice content.
 *
 * Rules (see docs/CONTENT_REVIEW.md):
 * - Arabic, transliteration, word glosses and short meanings are reused
 *   verbatim from the existing product library (web/src/data.jsx). Nothing
 *   here was generated: no Arabic, grading, doctrine or answers.
 * - Every item names its collection and number. A `transmittedCount` is set
 *   only where the cited narration itself gives a number, and is shown
 *   separately from the person's own optional goal.
 * - `status: "default"` items are shown publicly. `status: "needs-review"`
 *   items are excluded from public defaults and appear only in reviewer mode
 *   (/practice?review=1) until a qualified reviewer signs them off.
 * - Hadith text below is a short paraphrase for orientation, not a
 *   translation; the link opens the full narration and its translation.
 * - Audio is off for every item until a reviewer confirms that the clip
 *   matches the words on screen and that the recording's rights are clear.
 * - `voice` is an AI voice reading the short English meaning only. Arabic is
 *   never machine-voiced: it waits for a person's recording in `audio`.
 */
window.DHIKR_PRACTICE_CONTENT = {
  version: "2026-12-03.1",
  meaningCredit: "English meanings are the Dhikr Challenge editorial renderings already used in the app's library.",
  items: [
    {
      id: "subhanallah",
      voice: "/audio/meaning/subhanallah.mp3",
      status: "default",
      title: "SubhanAllah",
      arabic: "سُبْحَانَ ٱللَّهِ",
      lang: "ar",
      dir: "rtl",
      transliteration: "SubhanAllah",
      meaning: "Glory be to Allah",
      words: [["سُبْحَانَ", "subhana", "Glory be"], ["ٱللَّهِ", "Allahi", "of Allah"]],
      context: "One of the three phrases the Prophet ﷺ taught for after each obligatory prayer, alongside Alhamdulillah and Allahu Akbar. It is also said at any time.",
      transmittedCount: { count: 33, when: "after each obligatory prayer", source: "Sahih Muslim 597" },
      virtue: { text: "The narration describes forgiveness for the one who completes this sequence after prayer and ends with the tahlil. Read the full narration for its exact wording.", source: "Sahih Muslim 597" },
      differences: "Other authentic narrations give other numbers for the after-prayer sequence (for example Sahih Muslim 596 gives 33, 33 and 34). The app shows one narration at a time and does not merge them.",
      sources: [{ label: "Sahih Muslim 597", url: "https://sunnah.com/muslim:597", note: "Abu Hurayrah: the after-prayer sequence of 33." }],
      audio: null,
    },
    {
      id: "alhamdulillah",
      voice: "/audio/meaning/alhamdulillah.mp3",
      status: "default",
      title: "Alhamdulillah",
      arabic: "ٱلْحَمْدُ لِلَّهِ",
      lang: "ar",
      dir: "rtl",
      transliteration: "Alhamdulillah",
      meaning: "All praise is due to Allah",
      words: [["ٱلْحَمْدُ", "al-hamdu", "all praise"], ["لِلَّهِ", "lillahi", "belongs to Allah"]],
      context: "Praise after a blessing, small or immense, and the second phrase of the after-prayer sequence.",
      transmittedCount: { count: 33, when: "after each obligatory prayer", source: "Sahih Muslim 597" },
      virtue: { text: "The Prophet ﷺ described Alhamdulillah as filling the scale.", source: "Sahih Muslim 223" },
      differences: "Other authentic narrations give other numbers for the after-prayer sequence (for example Sahih Muslim 596). The app does not merge them.",
      sources: [
        { label: "Sahih Muslim 597", url: "https://sunnah.com/muslim:597", note: "The after-prayer sequence of 33." },
        { label: "Sahih Muslim 223", url: "https://sunnah.com/muslim:223", note: "Abu Malik al-Ash'ari: praise fills the scale." },
      ],
      audio: null,
    },
    {
      id: "allahu_akbar",
      voice: "/audio/meaning/allahu_akbar.mp3",
      status: "default",
      title: "Allahu Akbar",
      arabic: "ٱللَّهُ أَكْبَرُ",
      lang: "ar",
      dir: "rtl",
      transliteration: "Allahu Akbar",
      meaning: "Allah is the Greatest",
      words: [["ٱللَّهُ", "Allahu", "Allah"], ["أَكْبَرُ", "akbar", "is greater / the Greatest"]],
      context: "The third phrase of the after-prayer sequence, and a reminder when a worry feels too large.",
      transmittedCount: { count: 33, when: "after each obligatory prayer", source: "Sahih Muslim 597" },
      virtue: null,
      differences: "Sahih Muslim 596 gives 34 for this phrase in its version of the sequence. The app shows the number of the narration it cites and does not merge them.",
      sources: [{ label: "Sahih Muslim 597", url: "https://sunnah.com/muslim:597", note: "The after-prayer sequence of 33." }],
      audio: null,
    },
    {
      id: "astaghfirullah",
      voice: "/audio/meaning/astaghfirullah.mp3",
      status: "default",
      title: "Astaghfirullah",
      arabic: "أَسْتَغْفِرُ ٱللَّهَ",
      lang: "ar",
      dir: "rtl",
      transliteration: "Astaghfirullah",
      meaning: "I seek forgiveness from Allah",
      words: [["أَسْتَغْفِرُ", "astaghfiru", "I seek forgiveness"], ["ٱللَّهَ", "Allaha", "Allah"]],
      context: "A return after a mistake or a heavy moment. The Prophet ﷺ said it three times on finishing prayer, and said he sought forgiveness more than seventy times a day. That describes his own practice, not a number set for others.",
      transmittedCount: { count: 3, when: "on finishing the prayer", source: "Sahih Muslim 591" },
      virtue: null,
      differences: null,
      sources: [
        { label: "Sahih Muslim 591", url: "https://sunnah.com/muslim:591", note: "Thawban: three times after prayer." },
        { label: "Sahih al-Bukhari 6307", url: "https://sunnah.com/bukhari:6307", note: "Abu Hurayrah: more than seventy times a day." },
      ],
      audio: null,
    },
    {
      id: "hawqala",
      voice: "/audio/meaning/hawqala.mp3",
      status: "default",
      title: "La hawla wa la quwwata illa billah",
      arabic: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِٱللَّهِ",
      lang: "ar",
      dir: "rtl",
      transliteration: "La hawla wa la quwwata illa billah",
      meaning: "There is no power nor strength except with Allah",
      words: [["لَا حَوْلَ", "la hawla", "no power / change"], ["وَلَا قُوَّةَ", "wa la quwwata", "and no strength"], ["إِلَّا بِٱللَّهِ", "illa billah", "except by Allah"]],
      context: "When effort feels beyond you and you need to rely on Allah.",
      transmittedCount: null,
      virtue: { text: "The Prophet ﷺ called it a treasure from the treasures of Paradise.", source: "Sahih al-Bukhari 6409; Sahih Muslim 2704" },
      differences: null,
      sources: [
        { label: "Sahih al-Bukhari 6409", url: "https://sunnah.com/bukhari:6409", note: "Abu Musa al-Ash'ari." },
        { label: "Sahih Muslim 2704", url: "https://sunnah.com/muslim:2704", note: "Abu Musa al-Ash'ari." },
      ],
      audio: null,
    },
    {
      id: "la_ilaha_illallah",
      status: "needs-review",
      reviewReason: "The cited narration's grading must be stated by a qualified reviewer; the app does not grade hadith.",
      title: "La ilaha illallah",
      arabic: "لَا إِلَٰهَ إِلَّا ٱللَّهُ",
      lang: "ar",
      dir: "rtl",
      transliteration: "La ilaha illallah",
      meaning: "There is no god but Allah",
      words: [["لَا", "la", "no / there is not"], ["إِلَٰهَ", "ilaha", "god"], ["إِلَّا", "illa", "except"], ["ٱللَّهُ", "Allahu", "Allah"]],
      context: "The declaration of tawhid; renewing one's center and intention.",
      transmittedCount: null,
      virtue: { text: "Reported as the best dhikr.", source: "Jami' at-Tirmidhi 3383" },
      differences: null,
      sources: [{ label: "Jami' at-Tirmidhi 3383", url: "https://sunnah.com/tirmidhi:3383", note: "Jabir ibn 'Abdullah. Grading to be confirmed by reviewer." }],
      audio: null,
    },
    {
      id: "salawat",
      status: "needs-review",
      reviewReason: "The cited narration gives the virtue of sending blessings but not this exact short wording; a reviewer should confirm how to present the wording (for example alongside the fuller form).",
      title: "Salawat",
      arabic: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ",
      lang: "ar",
      dir: "rtl",
      transliteration: "Allahumma salli 'ala Muhammad",
      meaning: "O Allah, send blessings upon Muhammad ﷺ",
      words: null,
      context: "Especially on Friday, and whenever love for the Prophet ﷺ rises.",
      transmittedCount: null,
      virtue: { text: "Whoever sends blessings on the Prophet ﷺ once, Allah sends blessings on them ten times.", source: "Sahih Muslim 408" },
      differences: null,
      sources: [{ label: "Sahih Muslim 408", url: "https://sunnah.com/muslim:408", note: "Abu Hurayrah." }],
      audio: null,
    },
  ],
  // The existing clips are not used. Reasons are recorded so a reviewer can
  // resolve them: see docs/CONTENT_REVIEW.md.
  audioFindings: [
    "audio/alhamdulillah.mp3 and audio/allahu_akbar.mp3 are byte-identical (same SHA-256), so at least one is mislabelled.",
    "The clips run 5–37 seconds, much longer than the single phrases shown, so they likely contain longer Hisn al-Muslim adhkar.",
    "The upstream dataset is MIT-licensed code; it does not document the reciter or the recording rights.",
  ],
};
