/*
 * Start Dhikr — the private, on-device practice loop.
 *
 * Deliberately plain JavaScript with no dependencies: it must render and count
 * before React, Babel or Supabase load, when a CDN is blocked, and offline
 * after the first visit. It makes no network requests of its own. Counts,
 * preferences and reflections are written to this device's localStorage only.
 */
(function () {
  "use strict";

  var CONTENT = window.DHIKR_PRACTICE_CONTENT;
  var STORAGE_KEY = "dhikr-practice-v1";
  var GOAL_CHOICES = [null, 3, 10, 33, 100];
  var SIZE_MIN = 28, SIZE_MAX = 72, SIZE_STEP = 6, SIZE_DEFAULT = 46;
  var BOUNCE_MS = 90; // ignore accidental double-fires from one physical tap

  if (!CONTENT || !Array.isArray(CONTENT.items)) return;

  var reviewMode = /(?:^|[?&])review=1(?:&|$)/.test(window.location.search.slice(1));
  var ITEMS = CONTENT.items.filter(function (item) { return item.status === "default" || reviewMode; });
  if (!ITEMS.length) return;

  /* ---------- storage: honest about whether it persists ---------- */

  var storage = (function () {
    try {
      var probe = "__dhikr_probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch (error) {
      return null;
    }
  })();

  function blankState() {
    return { v: 1, current: ITEMS[0].id, counts: {}, goals: {}, prefs: {}, reflections: [] };
  }

  function readState() {
    if (!storage) return blankState();
    var raw = null;
    try { raw = storage.getItem(STORAGE_KEY); } catch (error) { return blankState(); }
    if (!raw) return blankState();
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.v !== 1 || typeof parsed.counts !== "object") throw new Error("shape");
      var state = blankState();
      state.current = typeof parsed.current === "string" ? parsed.current : state.current;
      state.counts = parsed.counts || {};
      state.goals = parsed.goals || {};
      state.prefs = parsed.prefs || {};
      state.reflections = Array.isArray(parsed.reflections) ? parsed.reflections : [];
      return state;
    } catch (error) {
      // Keep the unreadable copy rather than silently destroying it.
      try { storage.setItem(STORAGE_KEY + "-unreadable", raw); } catch (ignored) {}
      return blankState();
    }
  }

  var state = readState();
  var persisted = Boolean(storage);

  function writeState() {
    if (!storage) return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      persisted = false; // quota or a revoked permission: say so on screen
      return false;
    }
  }

  function item() {
    for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === state.current) return ITEMS[i];
    state.current = ITEMS[0].id;
    return ITEMS[0];
  }
  function count(id) { var n = state.counts[id || state.current]; return typeof n === "number" && n >= 0 ? Math.floor(n) : 0; }
  function goal(id) {
    var key = id || state.current;
    if (view.challenge && view.challenge.id === key) return view.challenge.goal;
    if (Object.prototype.hasOwnProperty.call(state.goals, key)) return state.goals[key];
    var it = ITEMS.filter(function (x) { return x.id === key; })[0];
    return it && it.transmittedCount ? it.transmittedCount.count : null;
  }
  function pref(name, fallback) { return Object.prototype.hasOwnProperty.call(state.prefs, name) ? state.prefs[name] : fallback; }

  /* ---------- tiny DOM helper ---------- */

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (key) {
      var value = attrs[key];
      if (value === null || value === undefined || value === false) return;
      if (key === "text") appendText(el, value);
      else if (key === "class") el.className = value;
      else if (key.slice(0, 2) === "on") el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value === true ? "" : value);
    });
    (children || []).forEach(function (child) {
      if (child === null || child === undefined || child === false) return;
      if (typeof child === "string") appendText(el, child);
      else el.appendChild(child);
    });
    return el;
  }

  // ﷺ inside English text: give it an Arabic font so it never renders as a box.
  function appendText(el, text) {
    var parts = String(text).split("ﷺ");
    parts.forEach(function (part, i) {
      if (part) el.appendChild(document.createTextNode(part));
      if (i < parts.length - 1) {
        var mark = document.createElement("span");
        mark.className = "dp-honorific";
        mark.lang = "ar";
        mark.textContent = "ﷺ";
        el.appendChild(mark);
      }
    });
  }

  /* ---------- view state (not persisted) ---------- */

  var view = { open: false, screen: "count", details: false, settings: false, picking: false, confirmReset: false, note: "", lastTap: 0, returnFocus: null, saved: false, draft: "" };
  var host = null;
  var liveRegion = null;

  function announce(text) {
    if (!liveRegion) return;
    liveRegion.textContent = "";
    // A fresh text node makes screen readers announce repeated values too.
    window.setTimeout(function () { liveRegion.textContent = text; }, 20);
  }

  /* ---------- actions: storage is always written first ---------- */

  function increment() {
    var now = Date.now();
    if (now - view.lastTap < BOUNCE_MS) return;
    view.lastTap = now;
    state.counts[state.current] = count() + 1;
    writeState(); // record locally before any UI, audio or other work
    view.confirmReset = false;
    var g = goal();
    var n = count();
    if (view.challenge && n === g) { render(); focus("[data-focus=counter]"); } else updateCounter();
    announce(g && n === g ? n + ". Your goal of " + g + " is reached." : String(n));
  }

  function undo() {
    var n = count();
    if (n <= 0) return;
    state.counts[state.current] = n - 1;
    writeState();
    view.confirmReset = false;
    updateCounter();
    announce("Undone. " + (n - 1));
  }

  function reset(confirmed) {
    if (!confirmed) { view.confirmReset = true; render(); focus("[data-focus=reset-confirm]"); return; }
    state.counts[state.current] = 0;
    writeState();
    view.confirmReset = false;
    render();
    focus("[data-focus=counter]");
    announce("Count reset to 0.");
  }

  function choose(id) {
    state.current = id;
    writeState();
    view.details = false;
    view.confirmReset = false;
    view.note = "";
    render();
    focus("[data-focus=arabic]");
  }

  function setGoal(value) {
    if (view.challenge) view.challenge = null;
    state.goals[state.current] = value;
    writeState();
    updateCounter();
  }

  function setPref(name, value) {
    state.prefs[name] = value;
    writeState();
    render();
  }

  function listen() {
    var it = item();
    if (it.audio && it.audio.reviewed && it.audio.src) sound(it.audio.src);
  }

  function sound(src) {
    view.note = "";
    try {
      if (view.sound) view.sound.pause(); // never two voices at once
      var audio = view.sound = new Audio(src);
      audio.preload = "none";
      var fail = function () { view.note = "Audio couldn’t play. Your count is safe and you can keep going."; renderNote(); };
      audio.addEventListener("error", fail);
      var played = audio.play();
      if (played && typeof played.catch === "function") played.catch(fail);
    } catch (error) {
      view.note = "Audio couldn’t play. Your count is safe and you can keep going.";
      renderNote();
    }
  }

  function finish() {
    view.screen = "meaning";
    view.saved = false;
    view.draft = "";
    render();
    focus("[data-focus=meaning-heading]");
  }

  function saveReflection(text) {
    var trimmed = String(text || "").trim().slice(0, 1000);
    if (!trimmed) return;
    state.reflections.push({ id: state.current, text: trimmed, at: new Date().toISOString().slice(0, 10) });
    if (state.reflections.length > 200) state.reflections = state.reflections.slice(-200);
    writeState();
    view.saved = true;
    view.draft = "";
    render();
    focus("[data-focus=reflection-status]");
  }

  /* ---------- rendering ---------- */

  function storageNotice() {
    if (persisted) {
      return h("p", { class: "dp-storage", id: "dp-storage" }, [
        h("span", { "aria-hidden": "true", class: "dp-dot" }),
        "Saved on this device only. Your count is not uploaded, and no account is needed.",
      ]);
    }
    return h("p", { class: "dp-storage dp-storage-warn", role: "status", id: "dp-storage" }, [
      "This browser isn’t letting the site save (private browsing or storage turned off). Your count works now but will be lost when this page is closed or refreshed.",
    ]);
  }

  function header(title) {
    return h("header", { class: "dp-top" }, [
      h("button", { type: "button", class: "dp-icon-btn", onclick: function () { close(); }, "data-focus": "close" }, [h("span", { "aria-hidden": "true", text: "← " }), h("span", { text: "Back" })]),
      h("h1", { class: "dp-title", id: "dp-title", text: title }),
      h("button", { type: "button", class: "dp-icon-btn", "aria-expanded": String(view.settings), "aria-controls": "dp-settings", onclick: function () { view.settings = !view.settings; render(); focus(view.settings ? "#dp-settings button" : "[data-focus=settings]"); }, "data-focus": "settings" }, [h("span", { "aria-hidden": "true", text: "Aa" }), h("span", { class: "dp-btn-label", text: " Display" })]),
    ]);
  }

  function toggle(label, name, fallback) {
    var on = Boolean(pref(name, fallback));
    return h("button", { type: "button", class: "dp-toggle", role: "switch", "aria-checked": String(on), onclick: function () { setPref(name, !on); focus("[data-pref=" + name + "]"); }, "data-pref": name }, [
      h("span", { class: "dp-toggle-track", "aria-hidden": "true" }, [h("span", { class: "dp-toggle-thumb" })]),
      h("span", { text: label }),
    ]);
  }

  function settingsPanel() {
    if (!view.settings) return null;
    var size = pref("arabicSize", SIZE_DEFAULT);
    var theme = pref("theme", "calm");
    return h("section", { id: "dp-settings", class: "dp-settings", "aria-label": "Display settings" }, [
      h("div", { class: "dp-setting-row" }, [
        h("span", { class: "dp-setting-label", id: "dp-size-label", text: "Arabic size" }),
        h("div", { class: "dp-stepper", role: "group", "aria-labelledby": "dp-size-label" }, [
          h("button", { type: "button", disabled: size <= SIZE_MIN, onclick: function () { setPref("arabicSize", Math.max(SIZE_MIN, size - SIZE_STEP)); focus("[data-size=down]"); }, "data-size": "down", text: "Smaller" }),
          h("output", { "aria-live": "polite", text: Math.round(size / SIZE_DEFAULT * 100) + "%" }),
          h("button", { type: "button", disabled: size >= SIZE_MAX, onclick: function () { setPref("arabicSize", Math.min(SIZE_MAX, size + SIZE_STEP)); focus("[data-size=up]"); }, "data-size": "up", text: "Larger" }),
        ]),
      ]),
      toggle("Show transliteration", "translit", true),
      toggle("Show meaning", "meaning", true),
      h("fieldset", { class: "dp-theme" }, [
        h("legend", { class: "dp-setting-label", text: "Contrast" }),
        h("div", { class: "dp-segment" }, [["calm", "Calm"], ["light", "Light"], ["contrast", "High contrast"]].map(function (pair) {
          return h("button", { type: "button", "aria-pressed": String(theme === pair[0]), onclick: function () { setPref("theme", pair[0]); focus("[data-theme-choice=" + pair[0] + "]"); }, "data-theme-choice": pair[0], text: pair[1] });
        })),
      ]),
      h("p", { class: "dp-fine", text: "Sound is off unless you press Listen. Display choices are saved on this device." }),
    ]);
  }

  function picker() {
    if (ITEMS.length < 2) return null;
    return h("nav", { class: "dp-picker", "aria-label": "Choose a dhikr" }, [
      h("div", { class: "dp-picker-bar" }, [
        h("span", { class: "dp-picker-current" }, [h("span", { class: "dp-muted", text: "Dhikr: " }), item().title]),
        h("button", { type: "button", class: "dp-link-btn", "aria-expanded": String(view.picking), "aria-controls": "dp-picker-list", onclick: function () { view.picking = !view.picking; render(); focus(view.picking ? "#dp-picker-list [aria-pressed=true]" : "[data-focus=change]"); }, "data-focus": "change", text: view.picking ? "Close" : "Change" }),
      ]),
      view.picking ? h("ul", { id: "dp-picker-list" }, ITEMS.map(function (it) {
        return h("li", null, [h("button", { type: "button", "aria-pressed": String(it.id === state.current), onclick: function () { view.picking = false; choose(it.id); }, text: it.title })]);
      })) : null,
    ]);
  }

  function detailsPanel(it) {
    var rows = [];
    rows.push(h("p", { text: it.context }));
    if (it.transmittedCount) {
      rows.push(h("p", { class: "dp-transmitted" }, [h("strong", { text: "Transmitted number: " }), it.transmittedCount.count + " " + it.transmittedCount.when + " (" + it.transmittedCount.source + ")."]));
    } else {
      rows.push(h("p", { class: "dp-transmitted" }, [h("strong", { text: "Transmitted number: " }), "none is given in the cited narrations. Your count is your own."]));
    }
    if (it.virtue) rows.push(h("p", null, [h("strong", { text: "In the sources: " }), it.virtue.text + " (" + it.virtue.source + ")"]));
    if (it.differences) rows.push(h("p", { class: "dp-differences" }, [h("strong", { text: "Scholarly note: " }), it.differences]));
    rows.push(h("h3", { class: "dp-subhead", text: "Sources" }));
    rows.push(h("ul", { class: "dp-sources" }, it.sources.map(function (s) {
      return h("li", null, [h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, [s.label, h("span", { class: "dp-sr", text: " (opens sunnah.com in a new tab)" })]), s.note ? " — " + s.note : ""]);
    })));
    rows.push(h("p", { class: "dp-fine", text: CONTENT.meaningCredit + " Source notes are short paraphrases; open the link for the full narration." }));
    if (it.status !== "default") rows.push(h("p", { class: "dp-review", text: "Reviewer mode — not shown publicly: " + it.reviewReason }));
    return h("section", { id: "dp-details", class: "dp-details", "aria-label": "About this dhikr" }, rows);
  }

  // The name starts with the counter's visible text ("3 of 33", or "3 tap" with
  // no goal) so voice control users can say what they see (WCAG 2.5.3).
  function counterLabel() {
    var g = goal();
    var n = count();
    return (g ? n + " of " + g + ", count " : n + ", tap to count ") + item().title + ".";
  }

  function counterBlock() {
    var g = goal();
    var n = count();
    var reached = g && n >= g;
    return h("section", { class: "dp-counter-area", "aria-label": "Counter" }, [
      h("p", { class: "dp-goal-line" + (reached ? " dp-reached" : ""), id: "dp-goal-line", text: reached ? "Your goal is reached. Continue, or finish when you’re ready." : (g ? "Your goal: " + g + " (optional, your choice)" : "No goal set — count freely.") }),
      h("button", { type: "button", class: "dp-counter" + (reached ? " dp-counter-reached" : ""), "aria-label": counterLabel(), "aria-describedby": "dp-counter-hint", onclick: increment, "data-focus": "counter" }, [
        h("span", { class: "dp-count", "aria-hidden": "true", text: String(n) }),
        " ", // the button's text reads "3 of 33", not "3of 33"; flex layout hides it
        h("span", { class: "dp-count-of", "aria-hidden": "true", text: g ? "of " + g : "tap" }),
      ]),
      h("p", { class: "dp-sr", id: "dp-counter-hint", text: "Press to add one. Undo and reset are below." }),
      view.confirmReset
        ? h("div", { class: "dp-actions dp-confirm", role: "group", "aria-label": "Confirm reset" }, [
            h("span", { text: "Reset " + item().title + " to 0?" }),
            h("button", { type: "button", class: "dp-secondary", onclick: function () { view.confirmReset = false; render(); focus("[data-focus=reset]"); }, text: "Keep count" }),
            h("button", { type: "button", class: "dp-danger", onclick: function () { reset(true); }, "data-focus": "reset-confirm", text: "Reset to 0" }),
          ])
        : h("div", { class: "dp-actions" }, [
            h("button", { type: "button", class: "dp-secondary", onclick: undo, disabled: n === 0, "aria-label": "Undo last count", "data-focus": "undo", text: "Undo" }),
            h("button", { type: "button", class: "dp-secondary", onclick: function () { reset(false); }, disabled: n === 0, "aria-label": "Reset count", "data-focus": "reset", text: "Reset" }),
            view.challenge && reached
              ? h("button", { type: "button", class: "dp-primary", onclick: function () { close({ fromHistory: true }); window.dispatchEvent(new CustomEvent("dhikr-practice:challenge", { detail: { done: true } })); }, "data-focus": "finish", text: "Done" })
              : h("button", { type: "button", class: "dp-primary", onclick: finish, "data-focus": "finish", text: "Finish" }),
          ]),
      h("label", { class: "dp-goal-select" }, [
        h("span", { text: "Your goal " }),
        (function () {
          var select = h("select", { onchange: function (event) { setGoal(event.target.value === "none" ? null : Number(event.target.value)); } }, (GOAL_CHOICES.indexOf(g) < 0 ? GOAL_CHOICES.concat(g) : GOAL_CHOICES).map(function (value) {
            var opt = h("option", { value: value === null ? "none" : String(value), text: value === null ? "No goal" : String(value) });
            if (value === g) opt.selected = true;
            return opt;
          }));
          return select;
        })(),
      ]),
    ]);
  }

  function arabicBlock(it, focusable) {
    var size = pref("arabicSize", SIZE_DEFAULT);
    return h("div", { class: "dp-text" }, [
      h("p", { class: "dp-arabic", lang: it.lang, dir: it.dir, style: "font-size:" + size + "px", tabindex: focusable ? "-1" : null, "data-focus": focusable ? "arabic" : null, text: it.arabic }),
      pref("translit", true) ? h("p", { class: "dp-translit", lang: "ar-Latn", text: it.transliteration }) : null,
      pref("meaning", true) ? h("p", { class: "dp-meaning", text: "“" + it.meaning + "”" }) : null,
    ]);
  }

  function countScreen() {
    var it = item();
    var hasAudio = Boolean(it.audio && it.audio.reviewed && it.audio.src);
    return [
      header("Count"),
      settingsPanel(),
      h("div", { class: "dp-body" }, [
        storageNotice(),
        picker(),
        h("section", { class: "dp-card", "aria-labelledby": "dp-current" }, [
          h("h2", { class: "dp-sr", id: "dp-current", text: it.title }),
          it.status !== "default" ? h("p", { class: "dp-review", text: "Reviewer mode — awaiting qualified review, not shown publicly." }) : null,
          arabicBlock(it, true),
          h("div", { class: "dp-card-actions" }, [
            h("button", { type: "button", class: "dp-link-btn", "aria-expanded": String(view.details), "aria-controls": "dp-details", onclick: function () { view.details = !view.details; render(); focus("[data-focus=details]"); }, "data-focus": "details", text: view.details ? "Hide context & source" : "Context & source" }),
            it.voice ? h("button", { type: "button", class: "dp-link-btn", onclick: function () { sound(it.voice); }, "data-focus": "voice", text: "Hear the meaning (AI voice)" }) : null,
            hasAudio ? h("button", { type: "button", class: "dp-link-btn", onclick: listen, text: "Listen" }) : null,
          ]),
          view.details ? detailsPanel(it) : null,
        ]),
        h("p", { class: "dp-note", role: "status", id: "dp-note", text: view.note }),
        counterBlock(),
        window.DhikrTabs ? window.DhikrTabs.bar("practice") : null,
      ]),
    ];
  }

  function wordTable(it) {
    if (!it.words || !it.words.length) return null;
    return h("table", { class: "dp-words" }, [
      h("caption", { class: "dp-sr", text: "Word by word" }),
      h("thead", null, [h("tr", null, [h("th", { scope: "col", text: "Arabic" }), h("th", { scope: "col", text: "Sound" }), h("th", { scope: "col", text: "Meaning" })])]),
      h("tbody", null, it.words.map(function (w) {
        return h("tr", null, [h("td", { lang: "ar", dir: "rtl", class: "dp-word-ar", text: w[0] }), h("td", { lang: "ar-Latn", text: w[1] }), h("td", { text: w[2] })]);
      })),
    ]);
  }

  function meaningScreen() {
    var it = item();
    var n = count();
    // Display changes and counts from another tab re-render this screen; the
    // draft lives in view state so an unsaved reflection is never wiped.
    var textarea = h("textarea", { id: "dp-reflection", maxlength: "1000", rows: "3", "aria-describedby": "dp-reflection-hint", oninput: function (event) { view.draft = event.target.value; } });
    textarea.value = view.draft;
    return [
      header("What did I just say?"),
      settingsPanel(),
      h("div", { class: "dp-body" }, [
        h("section", { class: "dp-card dp-meaning-card", "aria-labelledby": "dp-meaning-heading" }, [
          h("h2", { class: "dp-meaning-heading", id: "dp-meaning-heading", tabindex: "-1", "data-focus": "meaning-heading", text: "You said " + it.title + (n ? " " + n + (n === 1 ? " time" : " times") : "") + "." }),
          h("p", { class: "dp-arabic", lang: it.lang, dir: it.dir, style: "font-size:" + pref("arabicSize", SIZE_DEFAULT) + "px", text: it.arabic }),
          h("p", { class: "dp-translit", lang: "ar-Latn", text: it.transliteration }),
          h("p", { class: "dp-meaning dp-meaning-lg", text: "“" + it.meaning + "”" }),
          wordTable(it),
          h("p", { text: it.context }),
          h("p", { class: "dp-fine" }, ["Source: ", h("a", { href: it.sources[0].url, target: "_blank", rel: "noopener noreferrer" }, [it.sources[0].label, h("span", { class: "dp-sr", text: " (opens sunnah.com in a new tab)" })])]),
        ]),
        h("section", { class: "dp-card", "aria-labelledby": "dp-reflect-heading" }, [
          h("h2", { class: "dp-h2", id: "dp-reflect-heading", text: "A private reflection (optional)" }),
          h("label", { for: "dp-reflection", class: "dp-setting-label", text: "One line to carry with you" }),
          textarea,
          h("p", { class: "dp-fine", id: "dp-reflection-hint", text: persisted ? "Kept only on this device. It is never uploaded or shared." : "This browser isn’t saving, so a reflection would be lost when the page closes. It is never uploaded." }),
          h("div", { class: "dp-actions" }, [
            h("button", { type: "button", class: "dp-secondary", onclick: function () { saveReflection(textarea.value); }, text: "Keep on this device" }),
          ]),
          h("p", { class: "dp-saved", role: "status", tabindex: "-1", "data-focus": "reflection-status", text: view.saved ? "Kept on this device." : "" }),
        ]),
        h("section", { class: "dp-card dp-next", "aria-label": "What next" }, [
          h("p", { text: "Come back any day. There is no streak to keep and nothing to catch up on." }),
          h("div", { class: "dp-actions" }, [
            h("button", { type: "button", class: "dp-secondary", onclick: function () { state.counts[state.current] = 0; writeState(); view.screen = "count"; render(); focus("[data-focus=counter]"); }, text: "Begin again" }),
            h("button", { type: "button", class: "dp-secondary", onclick: function () { view.screen = "count"; render(); focus("[data-focus=counter]"); }, text: "Back to counter" }),
            view.challenge
              ? h("button", { type: "button", class: "dp-primary", onclick: function () { close({ fromHistory: true }); window.dispatchEvent(new CustomEvent("dhikr-practice:challenge")); }, text: "Back to the challenge" })
              : h("button", { type: "button", class: "dp-primary", onclick: function () { close({ fromHistory: true }); window.dispatchEvent(new CustomEvent("dhikr-practice:journey")); }, text: "Continue the 30-day path" }),
          ]),
          view.challenge ? null : h("p", { class: "dp-fine", text: "The 30-day path is optional and needs no account. Your place is saved on this device." }),
        ]),
      ]),
    ];
  }

  function applyTheme() {
    if (!host) return;
    host.setAttribute("data-theme", pref("theme", "calm"));
  }

  function render() {
    if (!host) return;
    applyTheme();
    var scrollTop = host.scrollTop;
    while (host.firstChild) host.removeChild(host.firstChild);
    var nodes = view.screen === "meaning" ? meaningScreen() : countScreen();
    nodes.forEach(function (n) { if (n) host.appendChild(n); });
    liveRegion = h("p", { class: "dp-sr", "aria-live": "polite", "aria-atomic": "true", id: "dp-live" });
    host.appendChild(liveRegion);
    host.scrollTop = scrollTop;
  }

  // Counting only touches the counter so focus and screen-reader position stay put.
  function updateCounter() {
    if (!host) return;
    var button = host.querySelector(".dp-counter");
    if (!button) return render();
    var g = goal(), n = count(), reached = g && n >= g;
    button.setAttribute("aria-label", counterLabel());
    button.classList.toggle("dp-counter-reached", Boolean(reached));
    button.querySelector(".dp-count").textContent = String(n);
    button.querySelector(".dp-count-of").textContent = g ? "of " + g : "tap";
    var line = host.querySelector("#dp-goal-line");
    line.textContent = reached ? "Your goal is reached. Continue, or finish when you’re ready." : (g ? "Your goal: " + g + " (optional, your choice)" : "No goal set — count freely.");
    line.classList.toggle("dp-reached", Boolean(reached));
    var undoBtn = host.querySelector("[data-focus=undo]");
    var resetBtn = host.querySelector("[data-focus=reset]");
    if (undoBtn) undoBtn.disabled = n === 0;
    if (resetBtn) resetBtn.disabled = n === 0;
    if (!persisted && !host.querySelector(".dp-storage-warn")) {
      var notice = host.querySelector("#dp-storage");
      if (notice) notice.replaceWith(storageNotice());
    }
  }

  function renderNote() {
    var note = host && host.querySelector("#dp-note");
    if (note) note.textContent = view.note;
  }

  function focus(selector) {
    window.requestAnimationFrame(function () {
      var el = host && host.querySelector(selector);
      if (el) el.focus({ preventScroll: false });
    });
  }

  function setBackgroundInert(on) {
    var root = document.getElementById("root");
    if (!root) return;
    if (on) { root.setAttribute("inert", ""); root.setAttribute("aria-hidden", "true"); }
    else { root.removeAttribute("inert"); root.removeAttribute("aria-hidden"); }
  }

  /* ---------- open / close and the /practice route ---------- */

  function open(id, options) {
    options = options || {};
    if (id && ITEMS.some(function (it) { return it.id === id; })) { state.current = id; writeState(); }
    // A challenge brings its own amount for this visit only; the saved goal is untouched.
    view.challenge = options.goal ? { id: state.current, goal: options.goal } : null;
    if (options.fresh) { state.counts[state.current] = 0; writeState(); }
    view.screen = "count";
    view.details = false;
    view.settings = false;
    view.picking = false;
    view.confirmReset = false;
    view.note = "";
    if (!view.open) view.returnFocus = document.activeElement;
    view.open = true;
    if (!host) {
      host = h("main", { id: "dhikr-practice", class: "dp-root", "aria-labelledby": "dp-title" });
      document.body.appendChild(host);
    }
    host.hidden = false;
    document.documentElement.classList.add("dp-open");
    setBackgroundInert(true);
    render();
    if (!options.fromHistory && window.location.pathname !== "/practice") {
      window.history.pushState({ dhikrPractice: true }, "", "/practice" + (reviewMode ? "?review=1" : ""));
    }
    focus("[data-focus=counter]");
  }

  function close(options) {
    options = options || {};
    if (!view.open) return;
    view.open = false;
    if (view.sound) { view.sound.pause(); view.sound = null; }
    if (host) host.hidden = true;
    document.documentElement.classList.remove("dp-open");
    setBackgroundInert(false);
    if (!options.fromHistory && window.location.pathname === "/practice") {
      if (window.history.state && window.history.state.dhikrPractice) window.history.back();
      else window.history.replaceState({}, "", "/");
    }
    var target = view.returnFocus;
    view.returnFocus = null;
    window.requestAnimationFrame(function () {
      if (target && document.contains(target) && typeof target.focus === "function") target.focus();
      else { var entry = document.querySelector("#root [data-start-dhikr], .menu-toggle"); if (entry) entry.focus(); }
    });
  }

  window.addEventListener("popstate", function () {
    if (window.location.pathname === "/practice") open(null, { fromHistory: true });
    else close({ fromHistory: true });
  });

  document.addEventListener("keydown", function (event) {
    if (!view.open) return;
    if (event.key === "Escape") {
      if (view.settings) { view.settings = false; render(); focus("[data-focus=settings]"); }
      else if (view.picking) { view.picking = false; render(); focus("[data-focus=change]"); }
      else if (view.confirmReset) { view.confirmReset = false; render(); focus("[data-focus=reset]"); }
      else close();
    }
  });

  // Another tab counted: show the same number here.
  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY) return;
    state = readState();
    if (view.open) render();
  });

  // Entry points: any element with data-start-dhikr opens the practice in place.
  document.addEventListener("click", function (event) {
    var trigger = event.target && event.target.closest && event.target.closest("[data-start-dhikr]");
    if (!trigger) return;
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(trigger.getAttribute("data-start-dhikr") || null);
  });

  window.DhikrPractice = {
    open: open,
    close: close,
    isOpen: function () { return view.open; },
    storageAvailable: function () { return persisted; },
    items: function () { return ITEMS.map(function (it) { return { id: it.id, title: it.title, arabic: it.arabic, meaning: it.meaning, isDefault: it.status === "default" }; }); },
  };

  if (window.location.pathname === "/practice") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { open(null, { fromHistory: true }); });
    else open(null, { fromHistory: true });
  }
})();
