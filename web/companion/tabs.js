/* The one row of tabs shared by prayer times, the 30-day path and the companion
 * pages, so they feel like one app. Each module registers the tabs it opens. */
(function () {
  "use strict";
  var ORDER = ["challenge", "prayer", "path", "quran", "sunnah", "zakat"];
  var tabs = {};
  var review = /(?:^|[?&])review=1(?:&|$)/.test(window.location.search.slice(1));

  function go(id) {
    var target = tabs[id];
    ORDER.forEach(function (key) { if (tabs[key] && tabs[key].owner !== target.owner) tabs[key].owner.close({ fromHistory: true }); });
    window.history.replaceState(window.history.state, "", "/" + id + (review ? "?review=1" : ""));
    target.owner.open(id, { fromHistory: true });
  }
  function bar(current) {
    var row = document.createElement("div");
    row.className = "sl-tabs"; row.setAttribute("role", "group"); row.setAttribute("aria-label", "Section");
    ORDER.forEach(function (id) {
      if (!tabs[id] || !tabs[id].visible) return;
      var b = document.createElement("button");
      b.type = "button"; b.className = "sl-tab"; b.textContent = tabs[id].label;
      b.setAttribute("aria-pressed", String(id === current)); b.setAttribute("data-tab", id);
      b.addEventListener("click", function () { if (id !== current) go(id); });
      row.appendChild(b);
    });
    return row;
  }
  window.DhikrTabs = {
    review: review, bar: bar, go: go,
    register: function (id, label, owner, visible) { tabs[id] = { label: label, owner: owner, visible: visible !== false }; },
    anyOpen: function () { return ORDER.some(function (id) { return tabs[id] && tabs[id].owner.isOpen(); }); },
  };
})();
