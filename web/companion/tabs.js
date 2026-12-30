/* The one menu shared by every screen: the same four places, always at the bottom.
 * Each module registers the screens it opens. */
(function () {
  "use strict";
  var ORDER = ["challenge", "quran", "prayer", "practice", "sunnah", "zakat"];
  var ICONS = {
    challenge: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z",
    quran: "M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zm0 0v13",
    prayer: "M12 7v5l3.5 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z",
    practice: "M12 5v14M5 12h14",
    sunnah: "M12 20C7 17 4 13.5 4 9.5 8 9.5 11 12 12 20zm0 0c0-8 4-11.5 8-11.5 0 5-3 9-8 11.5z",
    zakat: "M4 8h16v11H4zM4 8l3-3h10l3 3M12 11v5",
  };
  var tabs = {};
  var review = /(?:^|[?&])review=1(?:&|$)/.test(window.location.search.slice(1));

  function go(id) {
    var target = tabs[id];
    Object.keys(tabs).forEach(function (key) { if (tabs[key].owner !== target.owner) tabs[key].owner.close({ fromHistory: true }); });
    window.history.replaceState(window.history.state, "", "/" + id + (review ? "?review=1" : ""));
    target.owner.open(id, { fromHistory: true });
  }
  function icon(id) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); p.setAttribute("d", ICONS[id]); svg.appendChild(p);
    return svg;
  }
  function bar(current) {
    if (current === "path") current = "challenge"; // the 30 days are reached from the challenge
    var nav = document.createElement("nav");
    nav.className = "sl-tabs"; nav.setAttribute("aria-label", "Main");
    ORDER.forEach(function (id) {
      if (!tabs[id] || !tabs[id].visible) return;
      var b = document.createElement("button");
      b.type = "button"; b.className = "sl-tab"; b.setAttribute("data-tab", id);
      b.append(icon(id), tabs[id].label);
      if (id === current) b.setAttribute("aria-current", "page");
      b.addEventListener("click", function () { if (!tabs[id].owner.isOpen() || id !== current || window.location.pathname !== "/" + id) go(id); });
      nav.appendChild(b);
    });
    return nav;
  }
  window.DhikrTabs = {
    review: review, bar: bar, go: go,
    register: function (id, label, owner, visible) { tabs[id] = { label: label, owner: owner, visible: visible !== false }; },
    anyOpen: function () { return Object.keys(tabs).some(function (id) { return tabs[id].owner.isOpen(); }); },
  };
  window.DhikrTabs.register("practice", "Count", { open: function () { window.DhikrPractice.open(null, { fromHistory: true }); }, close: window.DhikrPractice.close, isOpen: window.DhikrPractice.isOpen });
})();
