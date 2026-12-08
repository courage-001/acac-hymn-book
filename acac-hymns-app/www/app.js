(function () {
  "use strict";

  var HYMNS = window.HYMNS || [];
  var byNumber = {};
  HYMNS.forEach(function (h) { byNumber[h.number] = h; });
  var MAX = HYMNS.length ? HYMNS[HYMNS.length - 1].number : 0;

  /* ---------- storage (safe) ---------- */
  function store(key, val) {
    try {
      if (val === undefined) { var v = localStorage.getItem("acac." + key); return v === null ? null : JSON.parse(v); }
      localStorage.setItem("acac." + key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  var favs = store("favs") || [];
  var theme = store("theme") || "system";
  var size = store("size") || 22;

  /* ---------- text helpers ---------- */
  // Lower-case, drop accents, apostrophes and punctuation so search ignores case and marks.
  function norm(s) {
    return String(s).toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/['\u2019\u2018`\u00b4]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function tidy(s) { return s.replace(/[\s,;:]+$/, ""); }

  // Pre-compute search text once
  HYMNS.forEach(function (h) {
    var all = [];
    h.stanzas.forEach(function (s) { s.lines.forEach(function (l) { all.push(l); }); });
    h._lines = all;
    h._first = norm(h.firstLine);
    h._text = norm(all.join(" "));
    h._label = tidy(h.firstLine);
  });

  /* ---------- search ---------- */
  function search(q) {
    var nq = norm(q);
    if (!nq) return HYMNS.map(function (h) { return { h: h, score: 0 }; });
    var tokens = nq.split(" ");
    var out = [];
    HYMNS.forEach(function (h) {
      for (var i = 0; i < tokens.length; i++) if (h._text.indexOf(tokens[i]) === -1) return;
      var score = 1;
      if (h._text.indexOf(nq) !== -1) score += 30;
      if (h._first.indexOf(nq) === 0) score += 100;
      else if (h._first.indexOf(nq) !== -1) score += 60;
      tokens.forEach(function (t) { if (h._first.indexOf(t) !== -1) score += 5; });
      out.push({ h: h, score: score });
    });
    out.sort(function (a, b) { return b.score - a.score || a.h.number - b.h.number; });
    return out;
  }

  function snippet(h, q) {
    var tokens = norm(q).split(" ").filter(Boolean);
    if (!tokens.length) return "";
    if (tokens.every(function (t) { return h._first.indexOf(t) !== -1; })) return "";
    var best = null;
    for (var i = 0; i < h._lines.length; i++) {
      var nl = norm(h._lines[i]);
      if (tokens.some(function (t) { return nl.indexOf(t) !== -1; })) { best = h._lines[i]; break; }
    }
    return best ? tidy(best) : "";
  }

  /* ---------- elements ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var viewList = $("viewList"), viewHymn = $("viewHymn");
  var listEl = $("list"), countEl = $("listCount");
  var searchInput = $("searchInput"), clearBtn = $("clearSearch");
  var goInput = $("goInput"), goMsg = $("goMsg");
  var backBtn = $("backBtn"), barTitle = $("barTitle");
  var tabAll = $("tabAll"), tabFav = $("tabFav"), favCount = $("favCount");
  var hymnEl = $("hymn"), favBtn = $("favBtn"), favLabel = $("favLabel");
  var prevBtn = $("prevBtn"), nextBtn = $("nextBtn");

  var mode = "all";      // "all" | "fav"
  var listScroll = 0;
  var currentNo = null;

  /* ---------- list rendering ---------- */
  function rowHTML(h, snip) {
    return '<button class="row" data-n="' + h.number + '">' +
      '<span class="num">' + h.number + '</span>' +
      '<span class="txt"><span class="first">' + esc(h._label) + '</span>' +
      (snip ? '<span class="snip">' + esc(snip) + '</span>' : '') + '</span>' +
      (favs.indexOf(h.number) !== -1 ? '<span class="dot" aria-label="Saved">\u2605</span>' : '') +
      '</button>';
  }

  function renderList() {
    var q = searchInput.value;
    clearBtn.hidden = !q;
    var results = search(q);
    if (mode === "fav") {
      results = results.filter(function (r) { return favs.indexOf(r.h.number) !== -1; });
      results.sort(function (a, b) { return q ? 0 : a.h.number - b.h.number; });
    }
    if (!results.length) {
      var msg;
      if (mode === "fav" && !favs.length) msg = '<strong>No saved hymns yet</strong>Open a hymn and tap Save to keep it here.';
      else if (q) msg = '<strong>No hymns found</strong>Try fewer letters or a different word.';
      else msg = '<strong>Nothing here yet</strong>';
      listEl.innerHTML = '<div class="empty">' + msg + '</div>';
      countEl.textContent = "";
      return;
    }
    var html = [];
    for (var i = 0; i < results.length; i++) html.push(rowHTML(results[i].h, q ? snippet(results[i].h, q) : ""));
    listEl.innerHTML = html.join("");
    if (q) countEl.textContent = results.length + (results.length === 1 ? " hymn found" : " hymns found");
    else countEl.textContent = mode === "fav" ? results.length + " saved" : MAX + " hymns";
  }

  /* ---------- hymn rendering ---------- */
  function renderHymn(n) {
    var h = byNumber[n];
    if (!h) { location.replace("#/"); return; }
    currentNo = n;
    var out = ['<h2 class="hymn-no">' + h.number + '</h2>'];
    h.stanzas.forEach(function (s) {
      if (s.type === "chorus") {
        out.push('<div class="chorus"><span class="tag">Chorus</span>' +
          s.lines.map(function (l) { return '<span class="ln">' + esc(l) + '</span>'; }).join("") + '</div>');
      } else {
        out.push('<div class="stanza"><span class="n">' + (s.n != null ? s.n : "") + '</span><p class="l">' +
          s.lines.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join("") + '</p></div>');
      }
    });
    hymnEl.innerHTML = out.join("");
    barTitle.textContent = "Hymn " + n;
    updateFavButton();
    prevBtn.disabled = !byNumber[n - 1];
    nextBtn.disabled = !byNumber[n + 1];
    prevBtn.textContent = byNumber[n - 1] ? "\u2039  " + (n - 1) : "";
    nextBtn.textContent = byNumber[n + 1] ? (n + 1) + "  \u203A" : "";
    prevBtn.setAttribute("aria-label", "Previous hymn");
    nextBtn.setAttribute("aria-label", "Next hymn");
    store("last", n);
  }

  function updateFavButton() {
    var on = favs.indexOf(currentNo) !== -1;
    favBtn.setAttribute("aria-pressed", on ? "true" : "false");
    favLabel.textContent = on ? "Saved" : "Save";
  }

  function updateFavCount() {
    favCount.textContent = favs.length;
    favCount.hidden = !favs.length;
  }

  /* ---------- routing (hash based, so the Android back button works) ---------- */
  function route() {
    var m = /^#\/hymn\/(\d+)$/.exec(location.hash);
    if (m) {
      if (viewList.hidden === false) listScroll = window.scrollY;
      viewList.hidden = true; viewHymn.hidden = false;
      backBtn.hidden = false;
      renderHymn(parseInt(m[1], 10));
      window.scrollTo(0, 0);
      return;
    }
    mode = location.hash === "#/saved" ? "fav" : "all";
    viewHymn.hidden = true; viewList.hidden = false;
    backBtn.hidden = true; barTitle.textContent = "ACAC";
    tabAll.setAttribute("aria-current", mode === "all" ? "page" : "false");
    tabFav.setAttribute("aria-current", mode === "fav" ? "page" : "false");
    $("goForm").hidden = mode === "fav";
    document.querySelector(".search").style.marginTop = mode === "fav" ? "0" : "";
    renderList();
    window.scrollTo(0, listScroll);
  }
  window.addEventListener("hashchange", route);

  /* ---------- events ---------- */
  listEl.addEventListener("click", function (e) {
    var row = e.target.closest(".row");
    if (row) location.hash = "#/hymn/" + row.getAttribute("data-n");
  });

  searchInput.addEventListener("input", function () { listScroll = 0; renderList(); });
  clearBtn.addEventListener("click", function () { searchInput.value = ""; listScroll = 0; renderList(); searchInput.focus(); });

  goInput.addEventListener("input", function () {
    goInput.value = goInput.value.replace(/\D/g, "");
    goMsg.textContent = "";
  });
  $("goForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var n = parseInt(goInput.value, 10);
    if (!n) { goMsg.textContent = "Type a hymn number."; return; }
    if (!byNumber[n]) { goMsg.textContent = "There is no hymn " + n + ". Hymns go from 1 to " + MAX + "."; return; }
    goMsg.textContent = ""; goInput.value = ""; goInput.blur();
    location.hash = "#/hymn/" + n;
  });

  backBtn.addEventListener("click", function () {
    if (history.length > 1) history.back(); else location.hash = "#/";
  });
  tabAll.addEventListener("click", function () { if (mode !== "all" || !viewHymn.hidden) { listScroll = 0; location.hash = "#/"; } });
  tabFav.addEventListener("click", function () { if (mode !== "fav" || !viewHymn.hidden) { listScroll = 0; location.hash = "#/saved"; } });

  prevBtn.addEventListener("click", function () { if (byNumber[currentNo - 1]) go(currentNo - 1); });
  nextBtn.addEventListener("click", function () { if (byNumber[currentNo + 1]) go(currentNo + 1); });
  function go(n) { location.replace("#/hymn/" + n); }

  favBtn.addEventListener("click", function () {
    var i = favs.indexOf(currentNo);
    if (i === -1) favs.push(currentNo); else favs.splice(i, 1);
    store("favs", favs);
    updateFavButton(); updateFavCount();
  });

  // Swipe left/right to move between hymns
  var sx = 0, sy = 0, st = 0;
  viewHymn.addEventListener("touchstart", function (e) { var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  viewHymn.addEventListener("touchend", function (e) {
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 600 || Math.abs(dx) < 90 || Math.abs(dy) > 45 || Math.abs(dx) < Math.abs(dy) * 2.5) return;
    if (dx < 0 && byNumber[currentNo + 1]) go(currentNo + 1);
    if (dx > 0 && byNumber[currentNo - 1]) go(currentNo - 1);
  }, { passive: true });

  /* ---------- text size ---------- */
  function setSize(px) {
    size = Math.max(16, Math.min(34, px));
    document.documentElement.style.setProperty("--hymn-size", size + "px");
    $("sizeRange").value = size;
    store("size", size);
  }
  $("smaller").addEventListener("click", function () { setSize(size - 2); });
  $("larger").addEventListener("click", function () { setSize(size + 2); });
  $("sizeRange").addEventListener("input", function (e) { setSize(parseInt(e.target.value, 10)); });

  /* ---------- theme ---------- */
  function setTheme(t) {
    theme = t;
    if (t === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
    store("theme", t);
    Array.prototype.forEach.call(document.querySelectorAll('input[name="theme"]'), function (r) { r.checked = r.value === t; });
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[name="theme"]'), function (r) {
    r.addEventListener("change", function () { if (r.checked) setTheme(r.value); });
  });

  /* ---------- settings sheet ---------- */
  var sheetWrap = $("sheetWrap");
  function openSheet() { sheetWrap.hidden = false; $("closeSheet").focus(); }
  function closeSheet() { sheetWrap.hidden = true; $("settingsBtn").focus(); }
  $("settingsBtn").addEventListener("click", openSheet);
  $("closeSheet").addEventListener("click", closeSheet);
  $("scrim").addEventListener("click", closeSheet);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheetWrap.hidden) closeSheet(); });

  /* ---------- start ---------- */
  setTheme(theme);
  setSize(size);
  updateFavCount();
  route();
})();
