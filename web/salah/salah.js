/*
 * Prayer times, qibla and the 30-day path.
 *
 * Same promises as Start Dhikr: plain JavaScript, no account, no network
 * requests, works offline after one visit. Location, settings and the path are
 * kept in this device's localStorage only.
 *
 * Times come from the open-source Adhan library (web/vendor). Nothing here is
 * a ruling: the method, Asr opinion and Hijri day are the person's to set to
 * match their mosque, and the page says so.
 *
 * The path moves at the person's own pace. It never shows missed days, streaks
 * or scores (see .agents/memory/product-trust-guardrails.md).
 */
(function () {
  "use strict";

  var KEY = "dhikr-salah-v1";
  var ROUTES = { "/prayer": "prayer", "/path": "path" };
  var PATH_DAYS = 30;
  var A = window.adhan;

  var PRAYERS = [["fajr", "Fajr"], ["sunrise", "Sunrise"], ["dhuhr", "Dhuhr"], ["asr", "Asr"], ["maghrib", "Maghrib"], ["isha", "Isha"]];
  var METHODS = [
    ["NorthAmerica", "ISNA (North America)"], ["MoonsightingCommittee", "Moonsighting Committee"],
    ["MuslimWorldLeague", "Muslim World League"], ["UmmAlQura", "Umm al-Qura (Makkah)"],
    ["Egyptian", "Egyptian Authority"], ["Karachi", "Karachi"], ["Dubai", "Dubai"], ["Qatar", "Qatar"],
    ["Kuwait", "Kuwait"], ["Singapore", "Singapore and Malaysia"], ["Turkey", "Turkey (approximate)"],
    ["Tehran", "Tehran"],
  ];
  var METHOD_BY_ZONE = {
    "Asia/Riyadh": "UmmAlQura", "Africa/Cairo": "Egyptian", "Asia/Karachi": "Karachi", "Asia/Kolkata": "Karachi",
    "Asia/Calcutta": "Karachi", "Asia/Dhaka": "Karachi", "Asia/Dubai": "Dubai", "Asia/Qatar": "Qatar", "Asia/Kuwait": "Kuwait",
    "Asia/Singapore": "Singapore", "Asia/Kuala_Lumpur": "Singapore", "Asia/Jakarta": "Singapore",
    "Europe/Istanbul": "Turkey", "Asia/Tehran": "Tehran", "Europe/London": "MoonsightingCommittee",
  };

  // How to approach each day. These describe attention, not reward or ruling.
  var FOCUS = [
    ["Say it slowly", "Leave a breath between each one. Fewer said with attention is enough for today."],
    ["Know every word", "Press Finish when you are done to see the phrase word by word."],
    ["Read where it comes from", "Open Context & source and read the full narration once."],
    ["Take it with you", "Say it while you walk, cook or wait today, away from the screen."],
    ["Say it for a quiet minute", "Put the phone face down after you begin. The count can wait."],
    ["Notice what stays", "Write one private line afterwards about what you noticed."],
  ];

  /* ---------- storage ---------- */

  function blank() { return { v: 1, place: null, method: "auto", asr: "Shafi", hijri: 0, path: [] }; }
  function read() {
    try {
      var saved = JSON.parse(window.localStorage.getItem(KEY));
      if (!saved || saved.v !== 1) return blank();
      var s = blank();
      var p = saved.place;
      if (p && isFinite(p.lat) && isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && validZone(p.tz)) s.place = p;
      if (METHODS.some(function (m) { return m[0] === saved.method; })) s.method = saved.method;
      if (saved.asr === "Hanafi") s.asr = "Hanafi";
      if ([-2, -1, 0, 1, 2].indexOf(saved.hijri) >= 0) s.hijri = saved.hijri;
      if (Array.isArray(saved.path)) s.path = saved.path.filter(function (d) { return /^\d{4}-\d\d-\d\d$/.test(d); }).slice(0, PATH_DAYS);
      return s;
    } catch (error) { return blank(); }
  }
  function write() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); saves = true; } catch (error) { saves = false; }
  }
  function validZone(tz) { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return typeof tz === "string"; } catch (error) { return false; } }

  var saves = true;
  var state = read();
  var view = { open: false, tab: "prayer", offset: 0, settings: false, note: "", picking: false, heading: null, compass: "off", returnFocus: null };
  var host = null, timer = null;

  /* ---------- dates: always the calendar of the chosen place ---------- */

  function deviceZone() { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; }
  function ymd(date, tz) {
    var out = {};
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric" })
      .formatToParts(date).forEach(function (p) { out[p.type] = Number(p.value); });
    return [out.year, out.month, out.day];
  }
  function shift(day, n) { var d = new Date(Date.UTC(day[0], day[1] - 1, day[2] + n)); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; }
  function noonUtc(day) { return new Date(Date.UTC(day[0], day[1] - 1, day[2], 12)); }
  function iso(day) { return day[0] + "-" + String(day[1]).padStart(2, "0") + "-" + String(day[2]).padStart(2, "0"); }
  function clock(date, tz) { return isNaN(date) ? "—" : new Intl.DateTimeFormat(undefined, { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(date); }
  function longDate(day) { return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(noonUtc(day)); }

  function shortDate(day) { return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(noonUtc(day)); }

  var MONTHS = ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
  function hijri(day) {
    var out = {};
    new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" })
      .formatToParts(noonUtc(shift(day, state.hijri))).forEach(function (p) { out[p.type] = parseInt(p.value, 10); });
    return { day: out.day, month: out.month, year: out.year, text: out.day + " " + MONTHS[out.month - 1] + " " + out.year };
  }
  function daysToRamadan(day) {
    for (var i = 0; i <= 60; i++) if (hijri(shift(day, i)).month === 9) return i;
    return null;
  }

  /* ---------- times ---------- */

  function methodFor(place) {
    if (state.method !== "auto") return state.method;
    if (METHOD_BY_ZONE[place.tz]) return METHOD_BY_ZONE[place.tz];
    if (place.lat > 14 && place.lon > -170 && place.lon < -50) return "NorthAmerica";
    return "MuslimWorldLeague";
  }
  function methodName(id) { return METHODS.filter(function (m) { return m[0] === id; })[0][1]; }

  function timesFor(day, place) {
    var coords = new A.Coordinates(place.lat, place.lon);
    var id = methodFor(place);
    var params = A.CalculationMethod[id]();
    params.madhab = A.Madhab[state.asr];
    params.highLatitudeRule = A.HighLatitudeRule.recommended(coords);
    // Umm al-Qura sets Isha 120 minutes after Maghrib in Ramadan, 90 otherwise.
    if (id === "UmmAlQura" && hijri(day).month === 9) params.adjustments.isha = 30;
    return new A.PrayerTimes(coords, new Date(day[0], day[1] - 1, day[2]), params);
  }

  function nextPrayer(now, place) {
    var today = ymd(now, place.tz);
    // Yesterday matters at high latitudes, where Isha can fall after midnight.
    for (var d = -1; d <= 1; d++) {
      var t = timesFor(shift(today, d), place);
      for (var i = 0; i < PRAYERS.length; i++) {
        if (PRAYERS[i][0] !== "sunrise" && t[PRAYERS[i][0]] > now) return { id: PRAYERS[i][0], name: PRAYERS[i][1], at: t[PRAYERS[i][0]], day: d };
      }
    }
    return null;
  }

  function until(at, now) {
    var minutes = Math.max(0, Math.ceil((at - now) / 60000));
    var hours = Math.floor(minutes / 60);
    return hours ? hours + " hr " + (minutes % 60) + " min" : minutes + " min";
  }

  /* ---------- phone calendar alerts ---------- */

  // A web page cannot sound an alert while it is closed. The phone's own
  // calendar can, so the times are handed to it as a file made on this device.
  function calendarFile(place, from, days) {
    var stamp = function (d) { return d.toISOString().replace(/[-:]|\.\d{3}/g, ""); };
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Dhikr Challenge//Prayer times//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Prayer times"];
    for (var i = 0; i < days; i++) {
      var day = shift(from, i), t = timesFor(day, place);
      PRAYERS.forEach(function (p) {
        if (p[0] === "sunrise" || isNaN(t[p[0]])) return;
        lines.push("BEGIN:VEVENT", "UID:" + iso(day) + "-" + p[0] + "@dhikrchallenge.com", "DTSTAMP:" + stamp(new Date()),
          "DTSTART:" + stamp(t[p[0]]), "DURATION:PT10M", "SUMMARY:" + p[1], "TRANSP:TRANSPARENT",
          "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + p[1], "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
      });
    }
    return lines.concat("END:VCALENDAR", "").join("\r\n");
  }
  function downloadCalendar() {
    var text = calendarFile(state.place, ymd(new Date(), state.place.tz), 30);
    var url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    var link = h("a", { href: url, download: "prayer-times.ics" });
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    say("Open the file and choose Add all. It covers 30 days, so come back for the next 30, or if you change city.");
  }

  /* ---------- actions ---------- */

  function say(text) { view.note = text; var el = host && host.querySelector("#sl-note"); if (el) el.textContent = text; }

  function locate() {
    if (!navigator.geolocation) return say("This browser can’t share a location. Choose a city instead.");
    say("Finding your location…");
    navigator.geolocation.getCurrentPosition(function (pos) {
      // Two decimals is about a kilometre: enough for prayer times and qibla.
      var round = function (n) { return Math.round(n * 100) / 100; };
      setPlace({ name: "My location", lat: round(pos.coords.latitude), lon: round(pos.coords.longitude), tz: deviceZone(), gps: true });
    }, function () { say("Location wasn’t shared. Choose a city instead."); }, { timeout: 15000, maximumAge: 600000 });
  }
  function setPlace(place) {
    state.place = place;
    write();
    view.note = ""; view.picking = false; view.offset = 0;
    render();
    focus("#sl-next");
  }

  function onOrientation(event) {
    var heading = null;
    if (typeof event.webkitCompassHeading === "number" && event.webkitCompassHeading >= 0) heading = event.webkitCompassHeading;
    else if (event.absolute && typeof event.alpha === "number") heading = 360 - event.alpha;
    if (heading === null) return;
    var turn = (window.screen.orientation && window.screen.orientation.angle) || 0;
    view.heading = (heading + turn + 360) % 360;
    if (view.compass !== "on") { view.compass = "on"; render(); }
    turnDial();
  }
  function startCompass() {
    var listen = function () {
      view.compass = "waiting";
      window.addEventListener("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", onOrientation);
      window.setTimeout(function () { if (view.compass === "waiting") { stopCompass(); say("No compass found on this device. Use the direction from north shown here."); } }, 2500);
    };
    var api = window.DeviceOrientationEvent;
    if (!api) return say("No compass found on this device. Use the direction from north shown here.");
    if (typeof api.requestPermission === "function") {
      api.requestPermission().then(function (answer) { if (answer === "granted") listen(); else say("Compass access wasn’t allowed."); }, function () { say("Compass access wasn’t allowed."); });
    } else listen();
  }
  function stopCompass() {
    window.removeEventListener("deviceorientationabsolute", onOrientation);
    window.removeEventListener("deviceorientation", onOrientation);
    view.compass = "off"; view.heading = null;
  }
  function turnDial() {
    var dial = host && host.querySelector(".sl-dial");
    if (!dial || view.heading === null) return;
    dial.style.transform = "rotate(" + -view.heading + "deg)";
    var off = Math.abs(((qibla() - view.heading + 540) % 360) - 180);
    var facing = host.querySelector("#sl-facing");
    var text = off <= 5 ? "You are facing the qibla." : "Turn until the gold mark is at the top.";
    if (facing && facing.textContent !== text) facing.textContent = text;
  }
  function qibla() { return A.Qibla(new A.Coordinates(state.place.lat, state.place.lon)); }
  function compassPoint(deg) { return ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(deg / 45) % 8]; }

  /* ---------- the 30-day path ---------- */

  function today() { return iso(ymd(new Date(), deviceZone())); }
  function pathDay(n) {
    var items = window.DhikrPractice.items().filter(function (it) { return it.isDefault; });
    return { n: n, item: items[(n - 1) % items.length], focus: FOCUS[Math.floor((n - 1) / items.length) % FOCUS.length] };
  }
  function finishDay() {
    if (state.path.indexOf(today()) >= 0 || state.path.length >= PATH_DAYS) return;
    state.path.push(today());
    write(); render(); focus("#sl-path-title");
  }
  function undoDay() {
    if (state.path[state.path.length - 1] !== today()) return;
    state.path.pop();
    write(); render(); focus("#sl-path-title");
  }
  function restartPath() { state.path = []; write(); render(); focus("#sl-path-title"); }

  function invite() {
    var text = "I’m starting a quiet 30 days of dhikr. Want to walk it alongside me? No scores, and nobody sees your count.";
    var url = "https://dhikrchallenge.com/path";
    if (navigator.share) return navigator.share({ title: "30 days of dhikr", text: text, url: url }).catch(function () {});
    if (!navigator.clipboard) return say(text + " " + url);
    navigator.clipboard.writeText(text + " " + url).then(function () { say("Invitation copied. Paste it to one person you trust."); }, function () { say(text + " " + url); });
  }

  function openPractice(id) {
    close({ fromHistory: true });
    window.DhikrPractice.open(id);
  }

  /* ---------- rendering ---------- */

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

  function choice(label, value, options, onpick) {
    return h("label", { class: "sl-choice" }, [h("span", { text: label }), h("select", { onchange: function (e) { onpick(e.target.value); write(); render(); } },
      options.map(function (o) { var opt = h("option", { value: String(o[0]), text: o[1] }); opt.selected = String(o[0]) === String(value); return opt; }))]);
  }

  function placePicker() {
    var cities = window.DHIKR_CITIES, flat = [];
    var select = h("select", { id: "sl-city", onchange: function (e) { var c = flat[Number(e.target.value)]; if (c) setPlace({ name: c[0], lat: c[1], lon: c[2], tz: c[3] }); } },
      [h("option", { value: "", text: "Choose a city" })].concat(Object.keys(cities).map(function (group) {
        return h("optgroup", { label: group }, cities[group].map(function (c) { flat.push(c); return h("option", { value: String(flat.length - 1), text: c[0] }); }));
      })));
    return h("section", { class: "dp-card sl-place", "aria-labelledby": "sl-place-title" }, [
      h("h2", { class: "dp-h2", id: "sl-place-title", text: "Where are you praying?" }),
      h("p", { class: "dp-fine", text: "Your location stays on this device. Times are worked out here, and nothing is uploaded." }),
      h("div", { class: "dp-actions" }, [button("Use my location", "dp-primary", locate, { id: "sl-locate" })]),
      h("label", { class: "sl-choice", for: "sl-city" }, [h("span", { text: "Or a city near you" }), select]),
    ]);
  }

  function settings(place) {
    return h("section", { class: "dp-card", id: "sl-settings", "aria-label": "Match your mosque" }, [
      h("h2", { class: "dp-h2", text: "Match your mosque" }),
      choice("Calculation method", state.method, [["auto", "Suggested: " + methodName(methodFor({ lat: place.lat, lon: place.lon, tz: place.tz }))]].concat(METHODS), function (v) { state.method = v; }),
      choice("Asr", state.asr, [["Shafi", "Earlier (Shafi'i, Maliki, Hanbali)"], ["Hanafi", "Later (Hanafi)"]], function (v) { state.asr = v; }),
      choice("Hijri date", state.hijri, [[-2, "2 days earlier"], [-1, "1 day earlier"], [0, "As calculated"], [1, "1 day later"], [2, "2 days later"]], function (v) { state.hijri = Number(v); }),
      h("p", { class: "dp-fine", text: "Mosques use different methods, and months can begin on different days depending on moon sighting. If these times differ from your mosque, follow your mosque." }),
    ]);
  }

  function ramadanLine(day, times, place) {
    var left = daysToRamadan(day);
    if (left === null) return null;
    if (left > 0) return h("p", { class: "sl-ramadan" }, [h("strong", { text: "Ramadan is expected in " + left + (left === 1 ? " day" : " days") }), ", around " + longDate(shift(day, left)) + ". Your community’s announcement decides the day."]);
    return h("p", { class: "sl-ramadan" }, [h("strong", { text: "Ramadan day " + hijri(day).day + ". " }), "The fast begins at Fajr, " + clock(times.fajr, place.tz) + ", and ends at Maghrib, " + clock(times.maghrib, place.tz) + "."]);
  }

  function prayerTab() {
    var place = state.place;
    if (!A) return [h("p", { class: "dp-card", text: "Prayer times couldn’t load. Please refresh the page." })];
    if (!place || view.picking) return [placePicker(), place ? button("Keep " + place.name, "dp-link-btn", function () { view.picking = false; render(); focus("#sl-next"); }) : null];

    var now = new Date(), day = shift(ymd(now, place.tz), view.offset), times = timesFor(day, place), next = nextPrayer(now, place);
    var unresolved = PRAYERS.some(function (p) { return isNaN(times[p[0]]); });
    var moved = place.gps && place.tz !== deviceZone();
    var bearing = qibla();
    return [
      h("div", { class: "sl-where" }, [
        h("span", null, [h("strong", { text: place.name }), " · " + hijri(day).text]),
        button("Change", "dp-link-btn", function () { view.picking = true; render(); focus("#sl-locate"); }, { "aria-label": "Change location" }),
      ]),
      moved ? h("p", { class: "dp-storage dp-storage-warn" }, ["Your time zone has changed since this location was saved. ", button("Update location", "dp-link-btn", locate)]) : null,
      next ? h("section", { class: "dp-card sl-next", id: "sl-next", tabindex: "-1", "aria-label": "Next prayer" }, [
        h("p", { class: "sl-label", text: "Next prayer" }),
        h("p", { class: "sl-next-name", text: next.name }),
        h("p", { class: "sl-next-time", text: clock(next.at, place.tz) + (next.day === 1 ? " tomorrow" : "") }),
        h("p", { class: "sl-until", id: "sl-until", text: "in " + until(next.at, now) }),
      ]) : null,
      ramadanLine(day, times, place),
      h("section", { class: "dp-card sl-day", "aria-labelledby": "sl-day-title" }, [
        h("div", { class: "sl-day-nav" }, [
          button("‹", "dp-icon-btn", function () { view.offset--; render(); focus("#sl-prev"); }, { "aria-label": "Previous day", id: "sl-prev" }),
          h("h2", { id: "sl-day-title", "aria-live": "polite", text: (view.offset === 0 ? "Today, " : "") + shortDate(day) }),
          button("›", "dp-icon-btn", function () { view.offset++; render(); focus("#sl-following"); }, { "aria-label": "Next day", id: "sl-following" }),
        ]),
        h("ul", { class: "sl-times" }, PRAYERS.map(function (p) {
          var isNext = next && next.day === view.offset && next.id === p[0];
          return h("li", { class: (isNext ? "sl-is-next" : "") + (p[0] === "sunrise" ? " sl-sunrise" : ""), "data-prayer": p[0], "data-time": isNaN(times[p[0]]) ? "" : times[p[0]].toISOString() }, [h("span", { text: p[1] }), h("span", { class: "sl-time", text: clock(times[p[0]], place.tz) })]);
        })),
        unresolved ? h("p", { class: "dp-fine", text: "The sun doesn’t rise or set normally here on this date, so some times can’t be calculated. Please ask your local mosque." }) : null,
        h("p", { class: "dp-fine", text: methodName(methodFor(place)) + " · " + (state.asr === "Hanafi" ? "later Asr" : "earlier Asr") }),
        h("div", { class: "dp-actions" }, [
          view.offset ? button("Back to today", "dp-secondary", function () { view.offset = 0; render(); focus("#sl-prev"); }) : null,
          button("Match your mosque", "dp-secondary", function () { view.settings = !view.settings; render(); focus(view.settings ? "#sl-settings select" : "#sl-match"); }, { id: "sl-match", "aria-expanded": String(view.settings), "aria-controls": "sl-settings" }),
        ]),
      ]),
      view.settings ? settings(place) : null,
      h("section", { class: "dp-card", "aria-labelledby": "sl-alerts-title" }, [
        h("h2", { class: "dp-h2", id: "sl-alerts-title", text: "Prayer alerts" }),
        h("p", { class: "sl-copy", text: "Put the next 30 days in your phone’s calendar and it will alert you at each prayer, even with this page closed." }),
        h("div", { class: "dp-actions" }, [button("Add to my calendar", "dp-secondary", downloadCalendar, { id: "sl-calendar" })]),
      ]),
      // Within the city a single bearing is meaningless at this precision.
      Math.abs(place.lat - 21.4225) < 0.15 && Math.abs(place.lon - 39.8262) < 0.15 ? h("section", { class: "dp-card sl-qibla" }, [
        h("h2", { class: "dp-h2", text: "Qibla" }), h("p", { class: "sl-copy", id: "sl-bearing", text: "You are in Makkah. Face the Kaaba, and follow the signs where you are." }),
      ]) : h("section", { class: "dp-card sl-qibla", "aria-labelledby": "sl-qibla-title" }, [
        h("h2", { class: "dp-h2", id: "sl-qibla-title", text: "Qibla" }),
        h("div", { class: "sl-compass", "aria-hidden": "true" }, [h("div", { class: "sl-dial" }, [h("span", { class: "sl-north", text: "N" }), h("span", { class: "sl-mark", style: "transform:rotate(" + bearing.toFixed(1) + "deg)" })])]),
        h("p", { class: "sl-copy", id: "sl-bearing", text: Math.round(bearing) + "° clockwise from north (" + compassPoint(bearing) + ")" }),
        view.compass === "on" ? h("p", { class: "dp-saved", id: "sl-facing", role: "status" }) : h("div", { class: "dp-actions" }, [button("Use my phone’s compass", "dp-secondary", startCompass, { id: "sl-compass" })]),
        h("p", { class: "dp-fine", text: "Phone compasses can be off by several degrees, more so near metal. Hold it flat and check against a mosque when you can." }),
      ]),
    ];
  }

  function pathTab() {
    var done = state.path.length, doneToday = state.path.indexOf(today()) >= 0, complete = done >= PATH_DAYS;
    var n = doneToday ? done : Math.min(done + 1, PATH_DAYS), d = pathDay(n);
    var rows = [];
    if (complete && !doneToday) {
      rows.push(h("section", { class: "dp-card sl-path-card" }, [
        h("h2", { class: "sl-path-title", id: "sl-path-title", tabindex: "-1", text: "You have walked all 30 days." }),
        h("p", { class: "sl-copy", text: "Keep whichever one stayed with you, or begin again." }),
        h("div", { class: "dp-actions" }, [button("Begin again", "dp-primary", restartPath)]),
      ]));
    } else {
      rows.push(h("section", { class: "dp-card sl-path-card", "aria-labelledby": "sl-path-title" }, [
        h("p", { class: "sl-label", text: "Day " + n + " of " + PATH_DAYS }),
        h("h2", { class: "sl-path-title", id: "sl-path-title", tabindex: "-1", text: d.item.title }),
        h("p", { class: "dp-arabic sl-path-ar", lang: "ar", dir: "rtl", text: d.item.arabic }),
        h("p", { class: "dp-meaning", text: "“" + d.item.meaning + "”" }),
        h("div", { class: "sl-focus" }, [h("h3", { text: d.focus[0] }), h("p", { text: d.focus[1] })]),
        doneToday
          ? h("p", { class: "dp-saved", role: "status", text: complete ? "That was day 30." : "Today is kept. The next one opens tomorrow, or whenever you return." })
          : null,
        h("div", { class: "dp-actions" }, [
          button(doneToday ? "Say it again" : "Begin", doneToday ? "dp-secondary" : "dp-primary", function () { openPractice(d.item.id); }, { id: "sl-begin" }),
          doneToday ? button("Undo", "dp-secondary", undoDay) : button("Done for today", "dp-secondary", finishDay, { id: "sl-done" }),
        ]),
      ]));
    }
    rows.push(h("p", { class: "dp-fine sl-center", text: "Go at your own pace. If you miss a day, this one waits for you." + (saves ? " Your place is saved on this device only." : " This browser isn’t saving, so your place will be lost when you close the page.") }));
    rows.push(h("section", { class: "dp-card", "aria-labelledby": "sl-invite-title" }, [
      h("h2", { class: "dp-h2", id: "sl-invite-title", text: "Walk it with someone" }),
      h("p", { class: "sl-copy", text: "Ask one person to do the same 30 days, and check in with each other in your own words. The app shares only the invitation, never your count or progress." }),
      h("div", { class: "dp-actions" }, [button("Invite someone", "dp-secondary", invite, { id: "sl-invite" })]),
    ]));
    return rows;
  }

  function tabButton(id, label) {
    return button(label, "sl-tab", function () {
      if (view.tab === id) return;
      view.tab = id; view.note = "";
      window.history.replaceState(window.history.state, "", id === "path" ? "/path" : "/prayer");
      render(); host.scrollTop = 0; focus("[data-tab=" + id + "]");
    }, { "aria-pressed": String(view.tab === id), "data-tab": id });
  }

  function render() {
    if (!host) return;
    var theme = "calm";
    try { theme = JSON.parse(window.localStorage.getItem("dhikr-practice-v1")).prefs.theme || "calm"; } catch (error) { /* not set yet */ }
    host.setAttribute("data-theme", theme);
    var top = host.scrollTop;
    host.replaceChildren(
      h("header", { class: "dp-top" }, [
        h("button", { type: "button", class: "dp-icon-btn", onclick: function () { close(); } }, [h("span", { "aria-hidden": "true", text: "← " }), "Back"]),
        h("h1", { class: "dp-title", id: "sl-title", tabindex: "-1", text: view.tab === "path" ? "30-day path" : "Prayer times" }),
        h("span", { class: "sl-spacer", "aria-hidden": "true" }),
      ]),
      h("div", { class: "dp-body" }, [
        h("div", { class: "sl-tabs", role: "group", "aria-label": "Section" }, [tabButton("prayer", "Prayer"), tabButton("path", "30 days")]),
        h("p", { class: "dp-note", role: "status", id: "sl-note", text: view.note }),
      ].concat(view.tab === "path" ? pathTab() : prayerTab())));
    host.scrollTop = top;
    turnDial();
  }

  // Keep the countdown honest without redrawing, and redraw when a prayer passes.
  var shownNext = null;
  function tick() {
    if (!view.open || view.tab !== "prayer" || !state.place || view.picking || !A || document.hidden) return;
    var now = new Date(), next = nextPrayer(now, state.place), el = host.querySelector("#sl-until");
    var key = next && next.at.getTime() + iso(ymd(now, state.place.tz));
    if (shownNext && key !== shownNext && !host.contains(document.activeElement && document.activeElement.closest("select"))) render();
    else if (el && next) el.textContent = "in " + until(next.at, now);
    shownNext = key;
  }

  function focus(selector) {
    window.requestAnimationFrame(function () { var el = host && host.querySelector(selector); if (el) el.focus(); });
  }
  function background(inert) {
    var root = document.getElementById("root");
    if (!root) return;
    if (inert) { root.setAttribute("inert", ""); root.setAttribute("aria-hidden", "true"); }
    else { root.removeAttribute("inert"); root.removeAttribute("aria-hidden"); }
  }

  function open(tab, options) {
    options = options || {};
    if (!view.open) view.returnFocus = document.activeElement;
    state = read();
    view.open = true; view.tab = tab === "path" ? "path" : "prayer"; view.offset = 0; view.settings = false; view.picking = false; view.note = "";
    if (!host) {
      host = h("main", { id: "dhikr-salah", class: "dp-root sl-root", "aria-labelledby": "sl-title" });
      document.body.appendChild(host);
    }
    host.hidden = false;
    document.documentElement.classList.add("dp-open");
    background(true);
    render();
    host.scrollTop = 0;
    if (!options.fromHistory) window.history.pushState({ dhikrSalah: true }, "", view.tab === "path" ? "/path" : "/prayer");
    focus("#sl-title");
    window.clearInterval(timer);
    shownNext = null;
    timer = window.setInterval(tick, 10000);
    tick();
  }

  function close(options) {
    options = options || {};
    if (!view.open) return;
    view.open = false;
    stopCompass();
    window.clearInterval(timer);
    host.hidden = true;
    document.documentElement.classList.remove("dp-open");
    background(false);
    if (!options.fromHistory) {
      if (window.history.state && window.history.state.dhikrSalah) window.history.back();
      else window.history.replaceState({}, "", "/");
    }
    var target = view.returnFocus;
    window.requestAnimationFrame(function () { if (!view.open && target && document.contains(target) && target.focus) target.focus(); });
  }

  window.addEventListener("popstate", function () {
    var tab = ROUTES[window.location.pathname];
    if (tab) open(tab, { fromHistory: true });
    else close({ fromHistory: true });
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
  document.addEventListener("keydown", function (event) { if (view.open && event.key === "Escape") close(); });
  window.addEventListener("storage", function (event) { if (event.key === KEY) { state = read(); if (view.open) render(); } });
  document.addEventListener("click", function (event) {
    var trigger = event.target && event.target.closest && event.target.closest("[data-open-salah]");
    if (!trigger || event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(trigger.getAttribute("data-open-salah"));
  });
  // "Continue the 30-day path" at the end of Start Dhikr.
  window.addEventListener("dhikr-practice:journey", function () { open("path"); });

  window.DhikrSalah = { open: open, close: close, isOpen: function () { return view.open; }, timesFor: timesFor, calendarFile: calendarFile, hijri: hijri };

  if (ROUTES[window.location.pathname]) open(ROUTES[window.location.pathname], { fromHistory: true });
})();
