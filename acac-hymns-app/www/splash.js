(function () {
  "use strict";
  // Shows one verse each time the app is opened, then moves on to the next one.
  var BASE_SECONDS = 6;      // how long a verse stays on screen
  var LONG_VERSE_WORDS = 40; // verses longer than this get a little extra time
  var MAX_SECONDS = 10;

  var verses = window.VERSES || [];
  var el = document.getElementById("splash");
  if (!el || !verses.length) return;

  try {
    var key = "acac.verseNext", idx = 0;
    try {
      var saved = localStorage.getItem(key);
      idx = saved === null ? 0 : parseInt(saved, 10);
      if (!(idx >= 0)) idx = 0;
    } catch (e) {
      idx = Math.floor(Date.now() / 86400000); // storage unavailable: change daily
    }
    idx = idx % verses.length;
    // Save the next position right away, so even a skipped verse moves things on.
    try { localStorage.setItem(key, String((idx + 1) % verses.length)); } catch (e) {}

    var v = verses[idx];
    document.getElementById("splashText").textContent = v.text;
    document.getElementById("splashRef").textContent = v.ref;

    var words = v.text.split(/\s+/).length;
    var seconds = BASE_SECONDS;
    if (words > LONG_VERSE_WORDS) seconds = Math.min(MAX_SECONDS, BASE_SECONDS + Math.ceil((words - LONG_VERSE_WORDS) / 10));

    var fill = document.getElementById("splashFill");
    fill.style.animationDuration = seconds + "s";

    var done = false, timer = null;
    var skip = document.getElementById("splashSkip");
    function close() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      el.classList.add("out");
      setTimeout(function () { el.hidden = true; }, 220);
    }
    skip.addEventListener("click", close);
    timer = setTimeout(close, seconds * 1000);

    el.hidden = false;
    skip.focus({ preventScroll: true });
  } catch (err) {
    el.hidden = true; // never block the hymn book if something goes wrong
  }
})();
