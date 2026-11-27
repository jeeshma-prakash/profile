// Work page motion, on top of about.js (cursor, counters, magnetic buttons
// and the .ab-intro/.ab-play classes that play the hero entrance once the
// preloader lifts).
//
// SHOWCASE (#case-studies): on big enough screens the section becomes a
// tall scroll track with a sticky full-screen stage (.is-pinned).
//   1. Hero: giant title + a curved film strip of every project.
//   2. Scrolling zooms the centre frame (the first project's real video)
//      up to the middle of the screen while the title parts and the strip
//      spreads away, then glides it to the left as the pastel glow fades to
//      cream and the project's details rise in on the right.
//   3. Further scrolling steps through each project: the next video wipes
//      over the last and its details swap in.
// Small screens, reduced motion and no-JS get the same content as a plain
// stacked list.
//
// INDEX (#index): discipline filters, list/grid toggle and a video preview
// that trails the cursor over the list.
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function play(v) {
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  function load(v) {
    if (!v.getAttribute('src') && v.dataset.src) v.setAttribute('src', v.dataset.src);
  }
  function scrollToY(y, immediate) {
    if (window.lenis) window.lenis.scrollTo(y, { immediate: !!immediate, duration: 1.6 });
    else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' });
  }

  // ======================= SHOWCASE =======================
  var show = document.getElementById('case-studies');
  var pin = show && show.querySelector('.wk-show__pin');
  var film = document.getElementById('wkFilm');
  var projWrap = document.getElementById('wkProjects');
  var frames = all('.wk-film__frame', film);
  var projs = all('.wk-proj', projWrap);
  var N = projs.length;
  var videos = projs.map(function (p) { return p.querySelector('video'); });
  var names = projs.map(function (p) { return p.querySelector('.wk-proj__title').textContent; });
  var media0 = projs[0] && projs[0].querySelector('.wk-proj__media');
  var hero = show && show.querySelector('.wk-show__hero');
  var t1 = show && show.querySelector('.wk-t--1');
  var t2 = show && show.querySelector('.wk-t--2');
  var fadeEls = show ? all('.wk-show__tag, .wk-show__cue', show) : [];
  var introEl = show && show.querySelector('.wk-show__intro');
  var countEl = document.getElementById('wkCount');
  var nextEl = document.getElementById('wkNext');
  var dots = all('#wkDots button');

  // scroll budget, in viewport heights
  var INTRO = 1.5;  // hero -> zoom -> settle on the first project
  var STEP = 0.9;   // per project
  var END = 0.35;   // hold on the last one before unpinning

  var pinned = false;
  var vw = innerWidth, vh = innerHeight;
  var R0, Rm, Re;          // media0: film-frame rect, centre-stage rect, resting rect
  var geo = [];            // film frame positions
  var cur = 0;
  var lastS = -1;
  var revealed = false;

  function lerpRect(a, b, t) {
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) };
  }

  function rectInPin(el) {
    var r = el.getBoundingClientRect();
    var p = pin.getBoundingClientRect();
    return { x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height };
  }

  // ---------- film strip: frames laid along a gentle curve ----------
  function layoutFilm() {
    var W = film.clientWidth, H = film.clientHeight;
    if (!W || !H) return;
    var fw = clamp(vw * 0.19, 150, 300);   // frame width incl. film edge
    var imgW = fw - 12, imgH = imgW / 1.6;
    var fh = imgH + 40;
    var cx = W / 2;
    var cy = pinned ? H * 0.54 : H / 2;
    var k = fh * 0.05;                       // curvature
    var step = fw - 1;                       // frames butt together
    geo = frames.map(function (f) {
      var j = parseInt(f.getAttribute('data-j'), 10) || 0;
      f.style.width = fw + 'px';
      return {
        el: f,
        j: j,
        x: cx + j * step - fw / 2,
        y: cy - k * j * j - fh / 2,
        rot: Math.atan2(-2 * k * j, step) * 180 / Math.PI
      };
    });
    // the centre frame's picture, in stage coordinates (film fills the stage)
    R0 = { x: cx - imgW / 2, y: cy - imgH / 2, w: imgW, h: imgH };
    film.classList.add('is-ready');
    placeFilm(pinned ? currentZoom() : 0);
  }

  function placeFilm(z) {
    for (var i = 0; i < geo.length; i++) {
      var g = geo[i];
      var sx = g.j * z * vw * 0.42;
      var sy = Math.abs(g.j) * z * vh * 0.08;
      g.el.style.transform = 'translate3d(' + (g.x + sx).toFixed(1) + 'px,' + (g.y + sy).toFixed(1) + 'px,0) rotate(' + (g.rot * (1 + z * 1.5)).toFixed(2) + 'deg)';
      g.el.style.opacity = g.j === 0 ? (1 - clamp(z * 4, 0, 1)).toFixed(3) : (1 - clamp(z * 1.4, 0, 1)).toFixed(3);
    }
  }

  var zoomNow = 0;
  function currentZoom() { return zoomNow; }

  // ---------- measurement ----------
  function measure() {
    if (!show) return;
    vw = innerWidth;
    vh = innerHeight;
    var want = !reduce && vw >= 900 && vh >= 640;
    if (want !== pinned) {
      pinned = want;
      show.classList.toggle('is-pinned', pinned);
      if (!pinned) unpin();
    }
    if (pinned) {
      show.style.height = (vh * (1 + INTRO + N * STEP + END)).toFixed(0) + 'px';
      media0.style.transform = '';
      Re = rectInPin(media0);
      var w = Math.min(vw * 0.72, (vh - 190) * 1.6);
      Rm = { x: (vw - w) / 2, y: (vh - w / 1.6) / 2, w: w, h: w / 1.6 };
      // clamp the case-study copy if the tallest project overflows the stage
      show.classList.remove('is-compact');
      var cs = getComputedStyle(projWrap);
      var room = projWrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var tallest = Math.max.apply(null, projs.map(function (p) { return p.offsetHeight; }));
      show.classList.toggle('is-compact', tallest > room);
      Re = rectInPin(media0);
    } else {
      show.style.height = '';
    }
    layoutFilm();
    lastS = -1;
    syncVideos();
  }

  function unpin() {
    [t1, t2, introEl, media0, hero].concat(fadeEls).forEach(function (el) {
      if (!el) return;
      el.style.transform = '';
      el.style.opacity = '';
      el.style.filter = '';
      el.style.visibility = '';
    });
    pin.style.removeProperty('--wk-o');
    show.classList.remove('is-revealed');
    revealed = false;
    zoomNow = 0;
    projs.forEach(function (p, i) {
      p.classList.remove('is-prev');
      p.classList.toggle('is-active', i === 0);
    });
    cur = 0;
  }

  // ---------- scroll choreography ----------
  function render(s) {
    var pi = clamp(s / INTRO, 0, 1);
    var z = ease(clamp(pi / 0.5, 0, 1));            // zoom to centre stage
    var m = ease(clamp((pi - 0.5) / 0.42, 0, 1));   // glide to the left
    zoomNow = z;

    // first project's video flies out of the film strip
    if (m >= 1) {
      media0.style.transform = '';
    } else {
      var r = lerpRect(lerpRect(R0, Rm, z), Re, m);
      media0.style.transform = 'translate3d(' + (r.x - Re.x).toFixed(1) + 'px,' + (r.y - Re.y).toFixed(1) + 'px,0) scale(' + (r.w / Re.w).toFixed(4) + ')';
    }

    pin.style.setProperty('--wk-o', (1 - m).toFixed(3));

    // the title parts, everything else fades
    t1.style.transform = 'translate3d(' + (-z * 8).toFixed(2) + 'vw,' + (-z * 50).toFixed(2) + 'vh,0)';
    t2.style.transform = 'translate3d(' + (z * 8).toFixed(2) + 'vw,' + (z * 50).toFixed(2) + 'vh,0)';
    var f = (1 - clamp(z * 2.4, 0, 1)).toFixed(3);
    for (var i = 0; i < fadeEls.length; i++) fadeEls[i].style.opacity = f;
    introEl.style.filter = 'opacity(' + f + ')';
    placeFilm(z);
    hero.style.visibility = z >= 1 ? 'hidden' : '';

    var rev = pi >= 0.9;
    if (rev !== revealed) {
      revealed = rev;
      show.classList.toggle('is-revealed', rev);
    }

    var idx = s < INTRO ? 0 : clamp(Math.floor((s - INTRO) / STEP), 0, N - 1);
    // back in the intro the first video flies back into the film strip, so
    // nothing may linger behind it: settle on project 0 with no wipe
    setActive(idx, s < INTRO);
  }

  function clearPrev() {
    projs.forEach(function (p) { p.classList.remove('is-prev'); });
  }

  function setActive(i, instant) {
    if (i === cur) {
      if (instant) clearPrev();
      return;
    }
    projWrap.style.setProperty('--wk-from', i > cur ? '100% 0 0 0' : '0 0 100% 0');
    void projWrap.offsetWidth; // commit the wipe direction before the switch
    clearPrev();
    projs[cur].classList.remove('is-active');
    if (!instant) projs[cur].classList.add('is-prev');
    projs[i].classList.toggle('is-instant', !!instant);
    projs[i].classList.add('is-active');
    if (instant) {
      void projs[i].offsetWidth;
      projs[i].classList.remove('is-instant');
    }
    cur = i;
    updateHud();
    syncVideos();
  }

  // once the incoming video has fully wiped over, drop the one beneath it
  projs.forEach(function (p) {
    var m = p.querySelector('.wk-proj__media');
    m.addEventListener('transitionend', function (e) {
      if (e.target === m && e.propertyName === 'clip-path' && p.classList.contains('is-active')) clearPrev();
    });
  });

  function updateHud() {
    if (countEl) countEl.textContent = pad(cur + 1);
    if (nextEl) nextEl.textContent = cur < N - 1 ? 'Next: ' + names[cur + 1] : 'Next: the full index';
    dots.forEach(function (d, i) { d.setAttribute('aria-current', String(i === cur)); });
  }

  // ---------- video: only what's on screen plays ----------
  var inView = projs.map(function () { return false; });
  function syncVideos() {
    videos.forEach(function (v, i) {
      if (!v) return;
      var on = pinned ? (i === cur || i === 0 && !revealed) : inView[i];
      if (on) {
        load(v);
        if (!reduce) play(v);
      } else if (!v.paused) {
        v.pause();
      }
      // warm up the next one so its wipe isn't a black frame
      if (pinned && i === cur + 1) { v.preload = 'auto'; load(v); }
    });
  }

  if (show && 'IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        inView[projs.indexOf(en.target)] = en.isIntersecting;
      });
      if (!pinned) syncVideos();
    }, { rootMargin: '150px 0px' });
    projs.forEach(function (p) { vio.observe(p); });
  } else {
    inView = inView.map(function () { return true; });
  }

  // ---------- jumping to a project ----------
  function jumpTo(i, immediate) {
    if (!show || i < 0 || i >= N) return;
    if (!pinned) {
      var py = projs[i].getBoundingClientRect().top + window.scrollY - 70;
      scrollToY(py, immediate);
      return;
    }
    var top = show.getBoundingClientRect().top + window.scrollY;
    scrollToY(top + (INTRO + i * STEP + 0.05) * vh, immediate);
  }

  function indexOfId(id) {
    for (var i = 0; i < N; i++) if (projs[i].id === id) return i;
    return -1;
  }

  // capture phase so smooth-scroll.js doesn't also scroll to the (pinned) element
  window.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var i = indexOfId(a.getAttribute('href').slice(1));
    if (i < 0) return;
    e.preventDefault();
    e.stopPropagation();
    jumpTo(i);
  }, true);

  frames.forEach(function (f) {
    f.addEventListener('click', function () { jumpTo(parseInt(f.getAttribute('data-jump'), 10)); });
  });
  dots.forEach(function (d, i) {
    d.addEventListener('click', function () { jumpTo(i); });
  });

  // ======================= INDEX =======================
  var section = document.getElementById('index');
  var table = document.getElementById('wkTable');
  var status = document.getElementById('wkStatus');
  var rows = all('.wk-row', table);
  var chips = all('.wk-chip');

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var f = chip.getAttribute('data-filter');
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
      var shown = 0;
      rows.forEach(function (row) {
        var match = f === 'all' || (' ' + row.getAttribute('data-cat') + ' ').indexOf(' ' + f + ' ') > -1;
        row.classList.toggle('is-out', !match);
        row.classList.remove('is-in');
        if (match) {
          void row.offsetWidth; // restart the entrance animation
          row.style.setProperty('--wk-d', (shown * 0.05).toFixed(2) + 's');
          row.classList.add('is-in');
          shown++;
        }
      });
      if (status) {
        status.textContent = f === 'all' ? '' : 'Showing ' + shown + ' of ' + rows.length + ' projects: ' + chip.firstChild.textContent.trim() + '.';
      }
    });
  });

  var viewBtns = all('.wk-view__btn');
  viewBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var grid = btn.getAttribute('data-view') === 'grid';
      viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      table.classList.toggle('is-grid', grid);
      if (section) section.classList.toggle('is-grid', grid);
      if (grid) hideFloat();
    });
  });

  // cursor-trailing video preview
  var float = document.querySelector('.wk-float');
  var fImg = float && float.querySelector('img');
  var fVid = float && float.querySelector('video');
  var fp = { x: 0, y: 0, tx: 0, ty: 0, on: false, seen: false };
  var hideTimer = null;

  function hideFloat() {
    if (!float) return;
    float.classList.remove('is-on');
    fp.on = false;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { if (!fp.on && fVid) fVid.pause(); }, 400);
  }

  if (float && finePointer && !reduce) {
    fVid.addEventListener('playing', function () { fVid.classList.add('is-playing'); });
    rows.forEach(function (row) {
      var poster = row.getAttribute('data-poster');
      row.addEventListener('pointerenter', function () {
        if (table.classList.contains('is-grid')) return;
        var src = row.getAttribute('data-video');
        if (fImg.getAttribute('src') !== poster) fImg.setAttribute('src', poster);
        if (fVid.getAttribute('src') !== src) {
          fVid.classList.remove('is-playing');
          fVid.setAttribute('src', src);
        }
        play(fVid);
        if (!fp.seen) { fp.x = fp.tx; fp.y = fp.ty; fp.seen = true; }
        float.classList.add('is-on');
        fp.on = true;
        clearTimeout(hideTimer);
      });
      row.addEventListener('pointerleave', hideFloat);
    });
    window.addEventListener('pointermove', function (e) {
      fp.tx = e.clientX;
      fp.ty = e.clientY;
    }, { passive: true });
  }

  // ======================= LOOP =======================
  function frame() {
    if (pinned) {
      var s = clamp(-show.getBoundingClientRect().top / vh, 0, INTRO + N * STEP + END);
      if (s !== lastS) {
        lastS = s;
        render(s);
      }
    }
    if (float && fp.on) {
      var dx = fp.tx - fp.x;
      fp.x = lerp(fp.x, fp.tx, 0.14);
      fp.y = lerp(fp.y, fp.ty, 0.14);
      var w = float.offsetWidth, h = float.offsetHeight;
      float.style.transform = 'translate3d(' + (fp.x - w / 2).toFixed(1) + 'px,' + (fp.y - h * 0.6).toFixed(1) + 'px,0) rotate(' + clamp(dx * 0.06, -10, 10).toFixed(2) + 'deg)';
    }
    requestAnimationFrame(frame);
  }

  if (show) {
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measure, 120);
    });
    window.addEventListener('load', function () {
      measure();
      // deep link (/work/#leggo) into the pinned stage
      var i = indexOfId(location.hash.slice(1));
      if (i > -1) jumpTo(i, true);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
    updateHud();
  }
  requestAnimationFrame(frame);
})();
