/*
 * Sunnah section and zakat guide: content awaiting a qualified reviewer.
 *
 * Rules (docs/CONTENT_REVIEW.md): nothing here is public while its status is
 * "needs-review". It can be read at /sunnah?review=1 and /zakat?review=1.
 * To approve an item, a named reviewer signs the table in CONTENT_REVIEW.md and
 * the item gets status "approved" plus approvedBy and approvedOn.
 *
 * "source" text is our short paraphrase, never a translation. The link opens the
 * full narration. No Arabic, grading or ruling was written for these items.
 */
window.DHIKR_COMPANION = {
  sunnahs: [
    { id: "small-steady", title: "Keep one small deed going", source: "The Prophet ﷺ said the deeds most loved by Allah are the most constant, even if small.", ref: "Sahih al-Bukhari 6464", url: "https://sunnah.com/bukhari:6464", today: "Choose one good deed small enough to do again tomorrow.", status: "needs-review" },
    { id: "greet", title: "Give salam first", source: "Asked which part of Islam is best, the Prophet ﷺ named feeding others and greeting those you know and those you don’t.", ref: "Sahih al-Bukhari 12", url: "https://sunnah.com/bukhari:12", today: "Greet one Muslim you don’t know.", status: "needs-review" },
    { id: "cheerful", title: "Meet people with a cheerful face", source: "The Prophet ﷺ said not to belittle any good deed, even meeting your brother with a cheerful face.", ref: "Sahih Muslim 2626", url: "https://sunnah.com/muslim:2626a", today: "Put your phone away and smile at the next person who comes home.", status: "needs-review" },
    { id: "good-word", title: "Speak good, or stay quiet", source: "The Prophet ﷺ tied faith in Allah and the Last Day to saying what is good or keeping silent.", ref: "Sahih al-Bukhari 6018", url: "https://sunnah.com/bukhari:6018", today: "Pause once before a reply you might regret.", status: "needs-review" },
    { id: "eating", title: "Say Allah’s name before you eat", source: "The Prophet ﷺ taught a young boy to mention Allah’s name, eat with the right hand, and eat from what is nearest.", ref: "Sahih al-Bukhari 5376", url: "https://sunnah.com/bukhari:5376", today: "Begin your next meal this way.", status: "needs-review" },
    { id: "drinking", title: "Drink in three breaths", source: "Anas said the Prophet ﷺ used to take three breaths while drinking.", ref: "Sahih al-Bukhari 5631", url: "https://sunnah.com/bukhari:5631", today: "Slow down your next glass of water.", status: "needs-review" },
    { id: "right-first", title: "Begin with the right", source: "Aisha said the Prophet ﷺ liked to begin with the right when putting on shoes, combing his hair and purifying himself.", ref: "Sahih al-Bukhari 168", url: "https://sunnah.com/bukhari:168", today: "Put your right shoe on first.", status: "needs-review" },
    { id: "siwak", title: "Clean your teeth before prayer", source: "The Prophet ﷺ said he would have ordered siwak with every prayer, were it not a hardship for his people.", ref: "Sahih al-Bukhari 887", url: "https://sunnah.com/bukhari:887", today: "Clean your teeth before one prayer.", status: "needs-review" },
    { id: "sleep", title: "Go to bed with wudu", source: "The Prophet ﷺ taught al-Bara to make wudu as for prayer, lie on the right side, and make dua before sleeping.", ref: "Sahih al-Bukhari 247", url: "https://sunnah.com/bukhari:247", today: "Make wudu before bed and read the dua in the full narration.", status: "needs-review" },
    { id: "visit", title: "Visit someone who is ill", source: "The Prophet ﷺ listed visiting the sick among the rights Muslims have over each other.", ref: "Sahih al-Bukhari 1240", url: "https://sunnah.com/bukhari:1240", today: "Visit or call one person who is unwell.", status: "needs-review" },
    { id: "suhoor", title: "Eat suhoor", source: "The Prophet ﷺ said to take suhoor, because there is blessing in it.", ref: "Sahih al-Bukhari 1923", url: "https://sunnah.com/bukhari:1923", today: "If you are fasting tomorrow, plan something small before Fajr.", status: "needs-review" },
    { id: "iftar", title: "Break the fast without delay", source: "The Prophet ﷺ said people remain upon good as long as they hasten to break the fast.", ref: "Sahih al-Bukhari 1957", url: "https://sunnah.com/bukhari:1957", today: "If you are fasting, have water or a date ready before Maghrib.", status: "needs-review" },
  ],
  zakat: {
    status: "needs-review",
    goldGrams: 85, silverGrams: 595, ratePerThousand: 25,
    sources: [
      { ref: "Quran 9:60", text: "Names who zakat is for.", url: "/quran#9:60" },
      { ref: "Sahih al-Bukhari 1405", text: "No zakat on less than five uqiyyah of silver.", url: "https://sunnah.com/bukhari:1405" },
      { ref: "Sahih al-Bukhari 1454", text: "Abu Bakr’s letter: one-fortieth on silver.", url: "https://sunnah.com/bukhari:1454" },
    ],
  },
};
