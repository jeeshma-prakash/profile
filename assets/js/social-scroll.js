// Socials: pinned horizontal rail of poster cards (all screen sizes). The
// section is given extra height equal to the track's overflow, the stage pins
// via position:sticky and the track translates left in lockstep with the
// scrolled distance. Each card gets --d (its centre's distance from the
// viewport centre) which bends the row into a shallow arc and spins its icon,
// and the track leans (--skew) with scroll velocity.
(function () {
  var section = document.getElementById('social');
  var stage = section && section.querySelector('.social__stage');
  var viewport = document.getElementById('socialViewport');
  var track = document.getElementById('socialTrack');
  if (!section || !stage || !viewport || !track) return;

  var slides = Array.prototype.slice.call(track.querySelectorAll('.social__slide'));
  var countEl = document.getElementById('socialCount');
  var fill = document.getElementById('socialFill');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var maxTranslate = 0;
  var x = 0;
  var lastX = 0;
  var skew = 0;
  var active = -1;
  var ticking = false;
  var lastP = -1;
  var lastWidth = 0;
  var trackBase = 0;   // track's left edge (viewport coords) before translation
  var centres = [];    // each slide's centre within the track, cached in measure()
  var lastD = [];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  section.classList.add('social--rail');

  function measure() {
    lastWidth = window.innerWidth;
    track.style.transform = '';
    lastP = -1;
    // slide geometry never changes while scrolling, so read it once here
    // instead of forcing a layout every frame in update()
    centres = slides.map(function (s) { return s.offsetLeft + s.offsetWidth / 2; });
    lastD = [];
    trackBase = track.getBoundingClientRect().left;
    // offsetWidth includes the track's end padding (scrollWidth may not)
    maxTranslate = Math.max(0, track.offsetWidth - viewport.clientWidth);
    // the stage's own height (100svh) stays put while mobile URL bars
    // show/hide, unlike innerHeight
    section.style.height = (stage.offsetHeight + maxTranslate) + 'px';
  }

  function update() {
    ticking = false;
    var rect = section.getBoundingClientRect();
    var p = maxTranslate > 0 ? clamp(-rect.top / maxTranslate) : 0;

    // off-screen (p pinned at 0 or 1) or not scrolled: only the lean below
    // may still be easing back to upright
    if (p !== lastP) {
      lastP = p;
      x = -p * maxTranslate;
      track.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
      if (fill) fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';

      // arc position for each card
      if (!reduce) {
        var vw = window.innerWidth;
        var trackLeft = trackBase + x;
        for (var i = 0; i < slides.length; i++) {
          var d = Math.max(-1.5, Math.min(1.5, (trackLeft + centres[i] - vw / 2) / vw)).toFixed(3);
          if (d !== lastD[i]) {
            lastD[i] = d;
            slides[i].style.setProperty('--d', d);
          }
        }
      }
    }

    // counter follows progress so it lands on the last card at the end
    var best = Math.round(p * (slides.length - 1));
    if (best !== active && countEl) {
      active = best;
      countEl.textContent = (best < 9 ? '0' : '') + (best + 1);
    }

    // lean with scroll speed, easing back to upright once it stops
    if (!reduce) {
      var target = Math.max(-6, Math.min(6, (x - lastX) * 0.12));
      skew += (target - skew) * 0.18;
      if (Math.abs(skew) < 0.01) skew = 0;
      track.style.setProperty('--skew', skew.toFixed(3) + 'deg');
      lastX = x;
      if (skew !== 0) requestTick();
    }
  }

  function requestTick() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', requestTick, { passive: true });
  // mobile browsers fire resize whenever the URL bar slides; only a width
  // change actually alters the rail's geometry
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastWidth) return;
    measure();
    requestTick();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); requestTick(); });

  measure();
  update();
})();
