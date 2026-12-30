/*
 * The challenge, Quran reader, Sunnah section and zakat guide.
 *
 * Plain JavaScript like the practice: no account, nothing uploaded, and what has
 * been opened keeps working offline. The Quran text is shown exactly as published
 * by the Tanzil Project and QuranEnc.com; both forbid changing it, so this file
 * never edits it (the opening Bismillah is only placed on its own line).
 */
(function () {
  "use strict";
  var KEY = "dhikr-companion-v1";
  var BASE = "/quran/v1/";
  var CACHE = "dhikr-quran-v1"; // the service worker reads and keeps the same cache
  var IDS = ["challenge", "quran", "sunnah", "zakat"];
  var TITLES = { challenge: "The challenge", quran: "Quran", sunnah: "Sunnah", zakat: "Zakat" };
  var CONTENT = window.DHIKR_COMPANION, TABS = window.DhikrTabs, PLAYER = window.DhikrPlayer, REVIEW = TABS.review;
  var SUNNAHS = CONTENT.sunnahs.filter(function (s) { return REVIEW || s.status === "approved"; });
  var ZAKAT_VISIBLE = REVIEW || CONTENT.zakat.status === "approved";

  var saves = true, state = read();
  var view = { open: false, tab: "quran", surah: null, by: "surah", filter: "", note: "", sunnah: 0, returnFocus: null, loadId: 0, zakat: { basis: "" } };
  var index = null, host = null, watcher = null;

  function read() {
    var s = { v: 1, last: null, translation: true, size: 34, kept: [], done: 0, begun: 0, mode: "ar", reciter: "alafasy" };
    try {
      var saved = JSON.parse(window.localStorage.getItem(KEY));
      if (!saved || saved.v !== 1) return s;
      if (Array.isArray(saved.last) && saved.last[0] >= 1 && saved.last[0] <= 114 && saved.last[1] >= 1) s.last = [saved.last[0] | 0, saved.last[1] | 0];
      s.translation = saved.translation !== false;
      if (saved.size >= 24 && saved.size <= 60) s.size = saved.size;
      if (["ar", "en", "both"].indexOf(saved.mode) >= 0) s.mode = saved.mode;
      if (PLAYER.RECITERS[saved.reciter]) s.reciter = saved.reciter;
      if (saved.done >= 1) s.done = saved.done | 0;
      if (saved.begun >= 1) s.begun = saved.begun | 0;
      if (Array.isArray(saved.kept)) s.kept = saved.kept.filter(function (id) { return typeof id === "string"; });
    } catch (error) { /* start fresh */ }
    return s;
  }
  function write() { try { window.localStorage.setItem(KEY, JSON.stringify(state)); saves = true; } catch (error) { saves = false; } }

  /* ---------- helpers ---------- */

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (value === null || value === undefined || value === false) return;
      if (key === "text") el.textContent = value;
      else if (key === "class") el.className = value;
      else if (key.slice(0, 2) === "on") el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value === true ? "" : value);
    });
    (children || []).forEach(function (child) { if (child) el.appendChild(typeof child === "string" ? document.createTextNode(child) : child); });
    return el;
  }
  function button(text, cls, onclick, attrs) { return h("button", Object.assign({ type: "button", class: cls, onclick: onclick, text: text }, attrs)); }
  function link(url, text) { var out = /^https/.test(url); return h("a", { href: url, target: out ? "_blank" : null, rel: out ? "noopener noreferrer" : null }, [text, out ? h("span", { class: "dp-sr", text: " (opens in a new tab)" }) : null]); }
  function focus(selector) { window.requestAnimationFrame(function () { var el = host && host.querySelector(selector); if (el) el.focus({ preventScroll: true }); }); }
  function say(text) { view.note = text; var el = host && host.querySelector("#cp-note"); if (el) el.textContent = text; }
  function pad(n) { return String(n).padStart(3, "0"); }
  function arabicDigits(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function plain(text) { return text.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").replace(/(.)\1+/g, "$1"); }

  function getJson(name) {
    return fetch(BASE + name + ".json").then(function (r) { if (!r.ok) throw new Error(name); return r.json(); });
  }
  function loadIndex() { return index ? Promise.resolve(index) : getJson("index").then(function (data) { index = data; return data; }); }

  /* ---------- the challenge ---------- */

  // One small challenge every three days, the same for everyone, so a group can do
  // it together without a server. Amounts rise gently over a 30-day round. Words,
  // meanings and reminders come only from items already public in Start Dhikr.
  var EVERY = 3, FIRST_DAY = Date.UTC(2026, 11, 30), DAY = 86400000;
  var ROUND = [["subhanallah", 10], ["alhamdulillah", 10], ["astaghfirullah", 30], ["quran", 5], ["hawqala", 10], ["allahu_akbar", 33], ["subhanallah", 33], ["alhamdulillah", 33], ["quran", 10], ["astaghfirullah", 100]];

  function challenge(date) {
    var now = date || new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var n = Math.max(0, Math.floor((today - FIRST_DAY) / DAY / EVERY)), pick = ROUND[n % ROUND.length];
    var out = { number: n + 1, id: pick[0], amount: pick[1], next: new Date(FIRST_DAY + (n + 1) * EVERY * DAY) };
    out.nextLabel = out.next.toLocaleDateString(undefined, { weekday: "long", timeZone: "UTC" });
    if (pick[0] === "quran") {
      out.title = "Read " + pick[1] + " verses of the Quran"; out.ask = "Read " + pick[1] + " verses of the Quran";
      out.why = "Start anywhere, or carry on from where you left off. " + (pick[1] === 5 ? "Five" : "Ten") + " verses read slowly, with their meaning, are enough.";
      return out;
    }
    var it = window.DHIKR_PRACTICE_CONTENT.items.filter(function (x) { return x.id === pick[0] && x.status === "default"; })[0];
    out.title = it.title; out.arabic = it.arabic; out.meaning = it.meaning; out.ask = "Say " + it.title + " " + pick[1] + " times";
    out.why = it.context; out.virtue = it.virtue; out.source = it.sources[0];
    return out;
  }
  function begin(amount) {
    var c = challenge(), fresh = state.begun !== c.number;
    state.begun = c.number; write();
    if (c.id === "quran") return TABS.go("quran");
    close({ fromHistory: true });
    window.DhikrPractice.open(c.id, { goal: amount, fresh: fresh });
  }
  function shareChallenge() {
    var c = challenge(), url = "https://dhikrchallenge.com/challenge";
    var text = "The Dhikr Challenge 📿\n\n" + c.ask + "." + (c.meaning ? "\n“" + c.meaning + "”" : "") + "\n\n" + c.why + (c.virtue ? "\n\n" + c.virtue.text + " (" + c.virtue.source + ")" : "") + "\n\nDo it here:";
    if (navigator.share) return navigator.share({ text: text, url: url }).catch(function () {});
    if (!navigator.clipboard) return say(text + " " + url);
    navigator.clipboard.writeText(text + " " + url).then(function () { say("Copied. Paste it into your group."); }, function () { say(text + " " + url); });
  }
  function reminderFile() {
    var c = challenge(), at = c.next.toISOString().slice(0, 10).replace(/-/g, "") + "T090000";
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Dhikr Challenge//Challenge//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:challenge-" + c.number + "@dhikrchallenge.com",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""), "DTSTART:" + at, "DURATION:PT10M", "RRULE:FREQ=DAILY;INTERVAL=" + EVERY + ";COUNT=20", "SUMMARY:New dhikr challenge",
      "DESCRIPTION:https://dhikrchallenge.com/challenge", "URL:https://dhikrchallenge.com/challenge", "TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:New dhikr challenge", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  }
  function remind() {
    var url = URL.createObjectURL(new Blob([reminderFile()], { type: "text/calendar;charset=utf-8" }));
    var a = h("a", { href: url, download: "dhikr-challenge.ics" });
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    say("Open the file and add it to your calendar. It reminds you at 9 AM when each new challenge opens, for 60 days.");
  }
  function challengeScreen() {
    var c = challenge(), done = state.done === c.number, small = c.id === "quran" ? 3 : 10;
    return [
      h("section", { class: "dp-card sl-path-card", "aria-labelledby": "cp-challenge-title" }, [
        h("p", { class: "sl-label", text: "Until " + c.nextLabel }),
        h("h2", { class: "sl-path-title", id: "cp-challenge-title", tabindex: "-1", text: c.ask }),
        c.arabic ? h("p", { class: "cp-challenge-ar", lang: "ar", dir: "rtl", text: c.arabic }) : null,
        c.meaning ? h("p", { class: "sl-copy", text: "“" + c.meaning + "”" }) : null,
        done ? h("p", { class: "cp-done", role: "status", text: "Done. The next challenge opens on " + c.nextLabel + "." }) : null,
        h("div", { class: "dp-actions" }, done
          ? [button("Undo", "dp-link-btn", function () { state.done = 0; write(); render(); focus("#cp-did"); }, { id: "cp-undo" })]
          : [button("Begin", "dp-primary", function () { begin(c.amount); }, { id: "cp-begin" }), button("I did it", "dp-secondary", function () { state.done = c.number; write(); render(); focus("#cp-challenge-title"); }, { id: "cp-did" })]),
        !done && c.id !== "quran" && c.amount > small ? button("Start smaller, with " + small, "dp-link-btn", function () { begin(small); }, { id: "cp-small" }) : null,
        h("div", { class: "sl-focus" }, [h("h3", { text: "Why this one" }), h("p", { text: c.why }),
          c.source ? h("details", { class: "cp-more" }, [h("summary", { text: "More and source" }), c.virtue ? h("p", { text: c.virtue.text }) : null, h("p", { class: "dp-fine" }, ["Read the full narration: ", link(c.source.url, c.source.label)]), h("p", { class: "dp-fine", text: "The amount is this challenge’s suggestion." })]) : null]),
      ]),
      h("section", { class: "dp-card cp-together" }, [h("h2", { class: "dp-h2", text: "Do it together" }),
        h("p", { class: "sl-copy", text: "Everyone gets the same challenge, and a new one opens every three days." }),
        h("div", { class: "dp-actions" }, [button("Share with your group", "dp-primary", shareChallenge, { id: "cp-share" }), button("Remind me", "dp-secondary", remind, { id: "cp-remind" })]),
        h("p", { class: "dp-fine", text: saves ? "Sharing sends the challenge only. What you do stays on this device." : "This browser isn’t saving, so your place will be lost when you close the page." })]),
      h("p", { class: "cp-path" }, ["Want something every day? ", h("a", { href: "/path", "data-open-salah": "path", onclick: function () { close({ fromHistory: true }); } }, ["Try the 30-day path"])]),
    ];
  }
  // Fills the homepage card before React loads; landing.jsx draws the same card after.
  function fillHome() {
    var c = challenge(), card = document.querySelector("#root .lp-card");
    if (!card) return;
    var set = function (sel, text) { var el = card.querySelector(sel); if (el) { el.textContent = text || ""; el.hidden = !text; } };
    set(".lp-card-ar", c.arabic); set(".lp-card-tr", c.ask); set(".lp-card-mean", c.meaning); set(".lp-card-src", "New challenge on " + c.nextLabel);
  }

  /* ---------- Quran: finding a place ---------- */

  function openAt(surah, ayah) {
    window.location.hash === "#" + surah + ":" + ayah ? show(surah, ayah)
      : (window.history.pushState({ dhikrCompanion: true, inner: true }, "", "/quran" + (REVIEW ? "?review=1" : "") + "#" + surah + ":" + ayah), show(surah, ayah));
  }
  function backToList() {
    if (window.history.state && window.history.state.inner) window.history.back();
    else { window.history.replaceState(window.history.state, "", "/quran" + (REVIEW ? "?review=1" : "")); view.surah = null; render(true); focus("#cp-title"); }
  }
  function fromHash() { var m = /^#(\d{1,3})(?::(\d{1,3}))?$/.exec(window.location.hash); return m && m[1] >= 1 && m[1] <= 114 ? [Number(m[1]), Number(m[2] || 1)] : null; }

  function listScreen() {
    var results = h("ul", { class: "cp-list" });
    function row(surah, ayah, label, note, arabic) {
      return h("li", null, [h("button", { type: "button", class: "cp-row", onclick: function () { openAt(surah, ayah); } }, [
        h("span", { class: "cp-num", text: label }), h("span", { class: "cp-names" }, [h("strong", { text: index.suras[surah - 1][1] }), h("span", { text: note })]),
        arabic ? h("span", { class: "cp-ar-name", lang: "ar", dir: "rtl", text: arabic }) : null])]);
    }
    function fill() {
      var words = plain(view.filter.trim()), items;
      if (view.by === "juz") items = index.juz.map(function (j, i) { return row(j[0], j[1], String(i + 1), "from verse " + j[1]); });
      else items = index.suras.map(function (s, i) {
        if (words && plain(s[1]).indexOf(words) < 0 && plain(s[2]).indexOf(words) < 0 && String(i + 1) !== view.filter.trim() && s[0].indexOf(view.filter.trim()) < 0) return null;
        return row(i + 1, 1, String(i + 1), s[2] + " · " + s[3] + " verses", s[0]);
      }).filter(Boolean);
      results.replaceChildren.apply(results, items.length ? items : [h("li", { class: "sl-copy", text: "No surah matches that. Try its number or part of its name." })]);
    }
    fill();
    var last = state.last && index.suras[state.last[0] - 1];
    return [
      last ? h("section", { class: "dp-card cp-continue" }, [
        h("p", { class: "sl-label", text: "Where you left off" }), h("p", { class: "sl-path-title", text: last[1] + ", verse " + state.last[1] }),
        h("div", { class: "dp-actions" }, [button("Continue reading", "dp-primary", function () { openAt(state.last[0], state.last[1]); }, { id: "cp-continue" })]),
      ]) : null,
      h("div", { class: "dp-segment", role: "group", "aria-label": "List by" }, [["surah", "Surah"], ["juz", "Juz"]].map(function (p) {
        return button(p[1], "", function () { view.by = p[0]; render(); focus("[data-by=" + p[0] + "]"); }, { "aria-pressed": String(view.by === p[0]), "data-by": p[0] });
      })),
      view.by === "surah" ? h("label", { class: "sl-choice cp-search" }, [h("span", { text: "Find a surah" }), h("input", { type: "search", id: "cp-search", value: view.filter, autocomplete: "off", oninput: function (e) { view.filter = e.target.value; fill(); } })]) : null,
      results,
      "caches" in window ? h("section", { class: "dp-card" }, [
        h("h2", { class: "dp-h2", text: "Read without internet" }), h("p", { class: "sl-copy", text: "Surahs you open are kept on this device. You can also keep all 114 now, about 3 MB." }),
        h("div", { class: "dp-actions" }, [button("Keep the whole Quran", "dp-secondary", keepAll, { id: "cp-offline" })]),
      ]) : null,
      credit(),
    ];
  }

  function keepAll(event) {
    var btn = event.currentTarget, urls = [BASE + "index.json"];
    for (var n = 1; n <= 114; n++) urls.push(BASE + pad(n) + ".json");
    btn.disabled = true; say("Keeping the Quran on this device…");
    window.caches.open(CACHE).then(function (cache) { return cache.addAll(urls); })
      .then(function () { say("Done. The whole Quran is on this device."); }, function () { say("That didn’t finish. Check your connection and try again."); btn.disabled = false; });
  }

  function credit() {
    return h("p", { class: "dp-fine cp-credit" }, ["Arabic: Tanzil Quran Text (Uthmani, Version 1.1), copyright Tanzil Project, shown unchanged. ", link("https://tanzil.net", "tanzil.net"),
      ". English: Rowwad Translation Center, " + index.translationVersion + ", shown unchanged from ", link("https://quranenc.com/en/browse/english_rwwad", "QuranEnc.com"), ". A translation explains the meaning; it is not the Quran itself. Recitation: ", link("https://quran.foundation", "Quran Foundation"), ", by the reciter you choose. English audio: QuranEnc.com. Audio streams from them when you press play."]);
  }

  /* ---------- Quran: reading ---------- */

  function show(surah, ayah) {
    var id = ++view.loadId;
    PLAYER.stop();
    view.surah = null; view.note = "Opening…";
    renderMessage("Opening…");
    Promise.all([loadIndex(), getJson(pad(surah))]).then(function (got) {
      if (id !== view.loadId || !view.open || view.tab !== "quran") return;
      view.note = ""; view.surah = { n: surah, data: got[1] };
      var at = Math.min(Math.max(1, ayah), got[1].ar.length);
      render(true);
      var target = host.querySelector("[data-ayah='" + at + "']");
      if (at > 1 && target) target.scrollIntoView({ block: "start" });
      else host.scrollTop = 0;
      focus(at > 1 ? "[data-ayah='" + at + "']" : "#cp-title");
      state.last = [surah, at]; write(); watch();
    }).catch(function () {
      if (id !== view.loadId || !view.open) return;
      renderMessage("This surah isn’t on this device yet. Connect to the internet and try again.", [button("Try again", "dp-primary", function () { show(surah, ayah); }), button("All surahs", "dp-secondary", function () { backToList(); })]);
    });
  }

  // Remember the verse at the top of the screen, so "Continue" needs no bookmarking.
  function watch() {
    if (watcher) host.removeEventListener("scroll", watcher);
    var wait = null;
    watcher = function () {
      window.clearTimeout(wait);
      wait = window.setTimeout(function () {
        if (!view.open || !view.surah || view.tab !== "quran") return;
        var verses = host.querySelectorAll("[data-ayah]"), top = 90, lo = 0, hi = verses.length - 1;
        while (lo < hi) { var mid = (lo + hi) >> 1; if (verses[mid].getBoundingClientRect().bottom > top) hi = mid; else lo = mid + 1; }
        state.last = [view.surah.n, Number(verses[lo].getAttribute("data-ayah"))]; write();
      }, 200);
    };
    host.addEventListener("scroll", watcher, { passive: true });
  }

  function surahScreen() {
    var n = view.surah.n, info = index.suras[n - 1], data = view.surah.data, opening = null;
    var verses = data.ar.map(function (text, i) {
      if (i === 0 && n !== 1 && n !== 9) { var words = text.split(" "); opening = words.slice(0, 4).join(" "); text = words.slice(4).join(" "); }
      return h("li", { class: "cp-ayah", "data-ayah": String(i + 1), tabindex: "-1", "aria-label": "Verse " + (i + 1) }, [
        h("button", { type: "button", class: "cp-play-verse", "aria-label": n + ":" + (i + 1) + ", listen from here", onclick: function () { listenFrom(i + 1); } }, [h("span", { "aria-hidden": "true", text: "▶ " }), n + ":" + (i + 1)]),
        h("p", { class: "cp-arabic", lang: "ar", dir: "rtl", style: "font-size:" + state.size + "px" }, [text + " ", h("span", { class: "cp-end", "aria-hidden": "true", text: "\u06DD" + arabicDigits(i + 1) })]),
        state.translation ? h("p", { class: "cp-translation" }, [data.en[i][0]]) : null,
        state.translation && data.en[i][1] ? h("details", { class: "cp-notes" }, [h("summary", { text: "Translator’s notes" }), h("p", { text: data.en[i][1] })]) : null,
      ]);
    });
    var resize = function (step) { return function () {
      state.size = Math.min(60, Math.max(24, state.size + step)); write();
      host.querySelectorAll(".cp-arabic,.cp-opening").forEach(function (el) { el.style.fontSize = state.size + "px"; });
    }; };
    return [
      h("div", { class: "cp-tools" }, [
        button("All surahs", "dp-link-btn", backToList, { id: "cp-all" }),
        h("div", { class: "cp-tool-set" }, [
          button("A−", "dp-icon-btn", resize(-4), { "aria-label": "A−, smaller Arabic" }), button("A+", "dp-icon-btn", resize(4), { "aria-label": "A+, larger Arabic" }),
          button("English", "dp-icon-btn cp-english", function () {
            var at = state.last[1]; state.translation = !state.translation; write(); render();
            var el = host.querySelector("[data-ayah='" + at + "']"); if (at > 1 && el) el.scrollIntoView({ block: "start" });
            focus(".cp-english");
          }, { "aria-pressed": String(state.translation) }),
        ]),
      ]),
      h("div", { class: "cp-head" }, [h("p", { class: "cp-head-ar", lang: "ar", dir: "rtl", text: info[0] }), h("p", { class: "sl-copy", text: info[2] + " · " + info[3] + " verses" }),
        opening ? h("p", { class: "cp-arabic cp-opening", lang: "ar", dir: "rtl", style: "font-size:" + state.size + "px", text: opening }) : null]),
      h("ol", { class: "cp-ayahs" }, verses),
      h("div", { class: "dp-actions" }, [
        n > 1 ? button("Previous: " + index.suras[n - 2][1], "dp-secondary", function () { openAt(n - 1, 1); }) : null,
        n < 114 ? button("Next: " + index.suras[n][1], "dp-primary", function () { openAt(n + 1, 1); }, { id: "cp-next" }) : null,
      ]),
      saves ? null : h("p", { class: "dp-storage dp-storage-warn", text: "This browser isn’t saving, so your place will be lost when you close the page." }),
      credit(),
      playerBar(),
    ];
  }

  /* ---------- Quran: listening ---------- */

  function listenFrom(ayah) {
    var n = view.surah.n;
    PLAYER.set(state);
    PLAYER.play({ surah: n, ayah: ayah, count: view.surah.data.ar.length, name: index.suras[n - 1][1] });
  }
  function pressPlay() { if (PLAYER.current()) PLAYER.toggle(); else listenFrom(state.last && state.last[0] === view.surah.n ? state.last[1] : 1); }
  function playerBar() {
    var choose = function (key, value) { state[key] = value; write(); PLAYER.set(state); };
    var panel = h("div", { class: "cp-voice", id: "cp-voice", hidden: true }, [
      h("div", { class: "dp-segment", role: "group", "aria-label": "Listen in" }, [["ar", "Arabic"], ["en", "English"], ["both", "Both"]].map(function (p) {
        return button(p[1], "", function (e) { choose("mode", p[0]); e.currentTarget.parentNode.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === e.currentTarget)); }); hear(); }, { "aria-pressed": String(state.mode === p[0]), "data-mode": p[0] });
      })),
      h("label", { class: "sl-choice" }, [h("span", { text: "Reciter" }), h("select", { id: "cp-reciter", onchange: function (e) { choose("reciter", e.target.value); hear(); } }, Object.keys(PLAYER.RECITERS).map(function (id) { return h("option", { value: id, selected: state.reciter === id, text: PLAYER.RECITERS[id][0] }); }))]),
    ]);
    return h("div", { class: "cp-player", role: "group", "aria-label": "Audio" }, [panel, h("div", { class: "cp-player-row" }, [
      h("button", { type: "button", class: "cp-play", id: "cp-play", "aria-label": "Listen", onclick: pressPlay }, [h("span", { "aria-hidden": "true", text: "▶" })]),
      h("p", { class: "cp-now", id: "cp-now", role: "status" }),
      button("‹", "dp-icon-btn", function () { PLAYER.move(-1); }, { "aria-label": "Previous verse", id: "cp-prev" }), button("›", "dp-icon-btn", function () { PLAYER.move(1); }, { "aria-label": "Next verse", id: "cp-skip" }),
      button("Voice", "dp-icon-btn", function (e) { panel.hidden = !panel.hidden; e.currentTarget.setAttribute("aria-expanded", String(!panel.hidden)); }, { "aria-expanded": "false", "aria-controls": "cp-voice", id: "cp-voice-btn" }),
    ])]);
  }
  // Updates the bar and the lit verse in place, so listening never disturbs reading.
  function hear(now) {
    if (!host || !view.surah || view.tab !== "quran") return;
    var on = PLAYER.current(), playing = Boolean(on && on.playing), play = host.querySelector("#cp-play"), was = host.querySelector(".cp-playing");
    if (!play) return;
    play.setAttribute("aria-label", playing ? "Pause" : "Listen"); play.firstChild.textContent = playing ? "❚❚" : "▶";
    host.querySelector("#cp-prev").disabled = host.querySelector("#cp-skip").hidden = !on;
    var voice = state.mode === "en" ? "English" : PLAYER.RECITERS[state.reciter][0] + (state.mode === "both" ? " and English" : "");
    host.querySelector("#cp-now").textContent = now && now.error ? now.error : on ? "Verse " + on.ayah + " of " + on.count : voice;
    var next = on && host.querySelector("[data-ayah='" + on.ayah + "']");
    if (was === next) return;
    var box = was && was.getBoundingClientRect(), following = !was || (box.bottom > 0 && box.top < window.innerHeight);
    if (was) was.classList.remove("cp-playing");
    if (!next) return;
    next.classList.add("cp-playing");
    var top = next.getBoundingClientRect().top;
    if (following && (was || top < 60 || top > window.innerHeight * 0.6)) next.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  PLAYER.on(hear);

  /* ---------- Sunnah ---------- */

  function reviewBadge() { return h("p", { class: "dp-review", text: "Reviewer view. Awaiting a qualified reviewer, not shown publicly." }); }
  function notYet(what) {
    return [h("section", { class: "dp-card sl-path-card" }, [h("h2", { class: "sl-path-title", text: "Being reviewed" }), h("p", { class: "sl-copy", text: what + " will open once a qualified person has checked it." }),
      h("div", { class: "dp-actions" }, [button("Read Quran", "dp-primary", function () { TABS.go("quran"); })])])];
  }
  function sunnahScreen() {
    if (!SUNNAHS.length) return notYet("This section");
    var s = SUNNAHS[view.sunnah % SUNNAHS.length], kept = state.kept.indexOf(s.id) >= 0;
    var mine = SUNNAHS.filter(function (x) { return state.kept.indexOf(x.id) >= 0; });
    return [
      s.status === "approved" ? null : reviewBadge(),
      h("section", { class: "dp-card sl-path-card", "aria-labelledby": "cp-sunnah-title" }, [
        h("h2", { class: "sl-path-title", id: "cp-sunnah-title", tabindex: "-1", text: s.title }),
        h("p", { class: "sl-copy", text: s.source }), h("p", { class: "dp-fine" }, ["Our short summary. Read the full narration: ", link(s.url, s.ref)]),
        h("div", { class: "sl-focus" }, [h("h3", { text: "Try it today" }), h("p", { text: s.today })]),
        h("div", { class: "dp-actions" }, [
          button(kept ? "Kept" : "Keep this one", kept ? "dp-secondary" : "dp-primary", function () {
            state.kept = kept ? state.kept.filter(function (id) { return id !== s.id; }) : state.kept.concat(s.id); write(); render(); focus("#cp-keep");
          }, { id: "cp-keep", "aria-pressed": String(kept) }),
          SUNNAHS.length > 1 ? button("Show another", "dp-secondary", function () { view.sunnah = (view.sunnah + 1) % SUNNAHS.length; render(); focus("#cp-sunnah-title"); }, { id: "cp-another" }) : null,
        ]),
      ]),
      mine.length ? h("section", { class: "dp-card" }, [h("h2", { class: "dp-h2", text: "The ones you keep" }), h("ul", { class: "cp-kept" }, mine.map(function (x) {
        return h("li", null, [button(x.title, "dp-link-btn", function () { view.sunnah = SUNNAHS.indexOf(x); render(); host.scrollTop = 0; focus("#cp-sunnah-title"); })]);
      })), h("p", { class: "dp-fine", text: saves ? "Private to this device. Nobody else sees this list." : "This browser isn’t saving, so this list will be lost when you close the page." })]) : null,
    ];
  }

  /* ---------- Zakat ---------- */

  // Money is worked out in whole cents, never floating-point amounts.
  function cents(text) { var t = String(text || "").replace(/[\s,]/g, ""); if (!t) return 0; return /^\d{1,12}(\.\d{0,2})?$/.test(t) ? Math.round(Number(t) * 100) : NaN; }
  function zakatDue(v) {
    var rules = CONTENT.zakat, have = 0, bad = false;
    ["cash", "metal", "invest", "stock", "owed"].forEach(function (k) { var c = cents(v[k]); if (isNaN(c)) bad = true; else have += c; });
    var debts = cents(v.debts), price = cents(v.price);
    if (bad || isNaN(debts) || isNaN(price)) return { error: "Use numbers only, such as 1250 or 1250.50." };
    var wealth = Math.max(0, have - debts), out = { wealth: wealth };
    if (!v.basis || !price) return out;
    out.nisab = price * (v.basis === "gold" ? rules.goldGrams : rules.silverGrams);
    out.due = wealth >= out.nisab ? Math.round(wealth * rules.ratePerThousand / 1000) : 0;
    return out;
  }
  function money(c) { return (c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function zakatScreen() {
    if (!ZAKAT_VISIBLE) return notYet("The zakat guide");
    var z = view.zakat, rules = CONTENT.zakat, result = h("div", { class: "cp-result", role: "status", id: "cp-result" });
    function update() {
      var r = zakatDue(z), lines;
      if (r.error) lines = [h("p", { text: r.error })];
      else if (r.nisab === undefined) lines = [h("p", { text: "Wealth counted: " + money(r.wealth) }), h("p", { class: "dp-fine", text: "Choose a threshold and enter today’s price per gram to finish." })];
      else lines = [h("p", { class: "sl-label", text: r.due ? "Estimated zakat" : "Estimated result" }), h("p", { class: "sl-path-title", text: r.due ? money(r.due) : "Below the threshold" }),
        h("p", { class: "dp-fine", text: "Wealth counted " + money(r.wealth) + ", threshold " + money(r.nisab) + (r.due ? ", at 2.5%." : ". Zakat isn’t due on this measure. You can still give in charity.") })];
      result.replaceChildren.apply(result, lines);
    }
    function field(key, label, hint) { return h("label", { class: "sl-choice" }, [h("span", { text: label }), hint ? h("small", { text: hint }) : null, h("input", { type: "text", inputmode: "decimal", autocomplete: "off", value: z[key] || "", "data-zakat": key, oninput: function (e) { z[key] = e.target.value; update(); } })]); }
    update();
    return [
      rules.status === "approved" ? null : reviewBadge(),
      h("p", { class: "sl-copy", text: "Estimate zakat on money and similar wealth you have held for one lunar year. Use one currency throughout. Nothing you type is saved or sent." }),
      h("section", { class: "dp-card" }, [h("h2", { class: "dp-h2", text: "What you have" }),
        field("cash", "Cash and bank balances"), field("metal", "Gold and silver, at today’s value", "Scholars differ on jewellery you wear. Ask one you trust whether to include it."),
        field("invest", "Shares and investments", "How much of a long-term or retirement account counts differs too."), field("stock", "Goods held for sale in a business"), field("owed", "Money owed to you that you expect back"),
        field("debts", "Debts due now, to subtract", "Views differ on long-term debts. Enter only what is due now.")]),
      h("section", { class: "dp-card" }, [h("h2", { class: "dp-h2", text: "The threshold (nisab)" }), h("p", { class: "sl-copy", text: "Zakat is due once wealth reaches the value of " + rules.goldGrams + " g of gold or " + rules.silverGrams + " g of silver. Silver is lower today, so more people would give. Scholars differ on which to use for money." }),
        h("div", { class: "dp-segment", role: "group", "aria-label": "Threshold" }, [["gold", "Gold"], ["silver", "Silver"]].map(function (p) { return button(p[1], "", function () { z.basis = p[0]; z.price = ""; render(); focus("[data-basis=" + p[0] + "]"); }, { "aria-pressed": String(z.basis === p[0]), "data-basis": p[0] }); })),
        z.basis ? field("price", "Today’s price of one gram of " + z.basis) : null]),
      h("section", { class: "dp-card" }, [result]),
      h("section", { class: "dp-card" }, [h("h2", { class: "dp-h2", text: "Sources" }), h("ul", { class: "dp-sources" }, rules.sources.map(function (s) { return h("li", null, [link(s.url, s.ref), ": " + s.text]); })),
        h("p", { class: "dp-fine", text: "This does not cover crops, livestock or Zakat al-Fitr. It is an estimate, not a ruling. Please confirm your own case with a qualified scholar." })]),
    ];
  }

  /* ---------- page ---------- */

  function shell(title, body) {
    var theme = "calm";
    try { theme = JSON.parse(window.localStorage.getItem("dhikr-practice-v1")).prefs.theme || "calm"; } catch (error) { /* not set yet */ }
    host.setAttribute("data-theme", theme);
    host.replaceChildren(
      h("header", { class: "dp-top" }, [h("button", { type: "button", class: "dp-icon-btn", onclick: function () { view.surah ? backToList() : close(); } }, [h("span", { "aria-hidden": "true", text: "← " }), "Back"]),
        h("h1", { class: "dp-title", id: "cp-title", tabindex: "-1", text: title }), h("span", { class: "sl-spacer", "aria-hidden": "true" })]),
      h("div", { class: "dp-body" }, [view.surah ? null : TABS.bar(view.tab), h("p", { class: "dp-note", role: "status", id: "cp-note", text: view.note })].concat(body)));
  }
  function renderMessage(text, actions) { shell("Quran", [h("section", { class: "dp-card sl-path-card" }, [h("p", { class: "sl-copy", text: text }), actions ? h("div", { class: "dp-actions" }, actions) : null])]); }
  function render(toTop) {
    if (!host) return;
    var top = toTop ? 0 : host.scrollTop;
    if (view.tab === "quran") shell(view.surah ? index.suras[view.surah.n - 1][1] : "Quran", view.surah ? surahScreen() : listScreen());
    else shell(TITLES[view.tab], view.tab === "challenge" ? challengeScreen() : view.tab === "sunnah" ? sunnahScreen() : zakatScreen());
    host.scrollTop = top;
    hear();
  }

  function background(inert) {
    var root = document.getElementById("root");
    if (!root) return;
    if (inert) { root.setAttribute("inert", ""); root.setAttribute("aria-hidden", "true"); } else { root.removeAttribute("inert"); root.removeAttribute("aria-hidden"); }
  }
  function open(tab, options) {
    options = options || {};
    if (!view.open) { view.returnFocus = document.activeElement; state = read(); }
    if (tab !== view.tab) view.sunnah = 0;
    view.open = true; view.tab = IDS.indexOf(tab) >= 0 ? tab : "quran"; view.surah = null; view.note = ""; PLAYER.stop();
    if (!host) { host = h("main", { id: "dhikr-companion", class: "dp-root sl-root cp-root", "aria-labelledby": "cp-title" }); document.body.appendChild(host); }
    host.hidden = false;
    document.documentElement.classList.add("dp-open");
    background(true);
    if (!options.fromHistory) window.history.pushState({ dhikrCompanion: true }, "", "/" + view.tab);
    var place = view.tab === "quran" && fromHash();
    if (place) return show(place[0], place[1]);
    if (view.tab !== "quran" || index) { render(true); return focus("#cp-title"); }
    var id = ++view.loadId;
    renderMessage("Opening…");
    loadIndex().then(function () { if (id === view.loadId && view.open && view.tab === "quran") { render(true); focus("#cp-title"); } }, function () {
      if (id === view.loadId && view.open) renderMessage("The Quran isn’t on this device yet. Connect to the internet and try again.", [button("Try again", "dp-primary", function () { open("quran", { fromHistory: true }); })]);
    });
  }
  function close(options) {
    options = options || {};
    if (!view.open) return;
    PLAYER.stop();
    view.open = false; view.surah = null; view.loadId++; view.zakat = { basis: "" };
    host.hidden = true;
    var other = TABS.anyOpen() || (window.DhikrPractice && window.DhikrPractice.isOpen());
    if (!other) { document.documentElement.classList.remove("dp-open"); background(false); }
    if (!options.fromHistory) { if (window.history.state && (window.history.state.dhikrCompanion || window.history.state.dhikrSalah)) window.history.back(); else window.history.replaceState({}, "", "/"); }
    var target = view.returnFocus;
    window.requestAnimationFrame(function () { if (!view.open && !other && target && document.contains(target) && target.focus) target.focus(); });
  }

  function route() { var id = window.location.pathname.slice(1); return IDS.indexOf(id) >= 0 ? id : null; }
  window.addEventListener("popstate", function () { var tab = route(); if (tab) open(tab, { fromHistory: true }); else close({ fromHistory: true }); });
  document.addEventListener("keydown", function (event) { if (view.open && event.key === "Escape") { if (view.surah) backToList(); else close(); } });
  document.addEventListener("click", function (event) {
    var trigger = event.target && event.target.closest && event.target.closest("[data-open-companion]");
    if (!trigger || event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); open(trigger.getAttribute("data-open-companion"));
  });

  var owner = { open: open, close: close, isOpen: function () { return view.open; } };
  TABS.register("challenge", "Challenge", owner);
  TABS.register("quran", "Quran", owner);
  TABS.register("sunnah", "Sunnah", owner, SUNNAHS.length > 0);
  TABS.register("zakat", "Zakat", owner, ZAKAT_VISIBLE);
  window.DhikrCompanion = Object.assign({ zakatDue: zakatDue, challenge: challenge, reminderFile: reminderFile }, owner);
  window.addEventListener("dhikr-practice:challenge", function (event) { if (event.detail && event.detail.done) { state = read(); state.done = challenge().number; write(); } open("challenge"); });
  fillHome();
  if (route()) open(route(), { fromHistory: true });
})();
