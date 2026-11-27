// About page motion: hero intro (after the preloader), live Kerala clock,
// scroll-lit manifesto, stat counters, cursor-trailing image on the
// disciplines list, pinned horizontal process track, image parallax,
// custom cursor and magnetic buttons. One rAF loop drives all scroll work.
(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // ---------- split hero words into letters ----------
  all('.ab-split').forEach(function (node, line) {
    var text = node.textContent;
    node.textContent = '';
    for (var i = 0; i < text.length; i++) {
      var c = document.createElement('span');
      c.className = 'ab-char';
      c.textContent = text[i];
      c.style.setProperty('--d', (0.15 + line * 0.18 + i * 0.045).toFixed(3) + 's');
      node.appendChild(c);
    }
  });

  // ---------- hero intro waits for the preloader curtain ----------
  function play() {
    if (!doc.classList.contains('ab-intro')) return;
    doc.classList.add('ab-play');
    setTimeout(function () { doc.classList.remove('ab-intro', 'ab-play'); }, 3200);
  }
  if (doc.classList.contains('ab-intro')) {
    var pre = document.getElementById('preloader');
    if (!pre || pre.classList.contains('preloader--done')) setTimeout(play, 300);
    else new MutationObserver(function (_, obs) {
      if (!pre.classList.contains('preloader--done')) return;
      obs.disconnect();
      setTimeout(play, 420);
    }).observe(pre, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- live clock (Asia/Kolkata) ----------
  var clock = document.getElementById('abClock');
  if (clock) {
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
    } catch (e) { fmt = null; }
    var tick = function () { if (fmt) clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 15000);
  }

  // ---------- manifesto: wrap words ----------
  var words = [];
  var manifesto = document.querySelector('[data-words]');
  if (manifesto && !reduce) {
    var parts = manifesto.textContent.trim().split(/\s+/);
    manifesto.textContent = '';
    parts.forEach(function (w, i) {
      var s = document.createElement('span');
      s.className = 'ab-word';
      s.textContent = w;
      manifesto.appendChild(s);
      if (i < parts.length - 1) manifesto.appendChild(document.createTextNode(' '));
      words.push(s);
    });
  }

  // ---------- stat counters ----------
  var counters = all('[data-count]');
  function runCount(el) {
    var to = parseInt(el.getAttribute('data-count'), 10) || 0;
    if (reduce) { el.textContent = String(to).padStart(2, '0'); return; }
    var start = null;
    function step(t) {
      if (!start) start = t;
      var p = clamp((t - start) / 1400, 0, 1);
      var e = 1 - Math.pow(1 - p, 4);
      el.textContent = String(Math.round(to * e)).padStart(2, '0');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        cio.unobserve(en.target);
        runCount(en.target);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { cio.observe(c); });
  } else counters.forEach(runCount);

  // ---------- disciplines: cursor-trailing image ----------
  var float = document.querySelector('.ab-do__float');
  var floatImg = float && float.querySelector('img');
  var floatPos = { x: 0, y: 0, tx: 0, ty: 0, on: false };
  if (float && finePointer && !reduce) {
    // warm the cache so the swap is instant
    all('.ab-do__item').forEach(function (item) {
      var src = item.getAttribute('data-img');
      if (src) { var i = new Image(); i.src = src; }
      item.addEventListener('pointerenter', function () {
        if (floatImg.getAttribute('src') !== src) floatImg.setAttribute('src', src);
        float.classList.add('is-on');
        floatPos.on = true;
      });
      item.addEventListener('pointerleave', function () {
        float.classList.remove('is-on');
        floatPos.on = false;
      });
    });
  }

  // ---------- process: pinned horizontal track ----------
  var proc = document.getElementById('process');
  var procTrack = document.getElementById('abProcessTrack');
  var procFill = document.getElementById('abProcessFill');
  var procDist = 0;
  var procStatic = true;
  function measureProcess() {
    if (!proc) return;
    procStatic = reduce || window.innerWidth < 860;
    proc.classList.toggle('is-static', procStatic);
    if (procStatic) { proc.style.height = ''; procTrack.style.transform = ''; return; }
    procDist = Math.max(0, procTrack.scrollWidth - window.innerWidth);
    proc.style.height = (window.innerHeight + procDist) + 'px';
  }

  // ---------- parallax targets ----------
  var parallax = all('.ab-venture__media img, .ab-hero__frame img').map(function (img) {
    return { img: img, box: img.parentNode, hero: !!img.closest('.ab-hero') };
  });

  // ---------- custom cursor (styles from home-premium.css) ----------
  var cursor = null, ring = null, label = null;
  var pointer = { x: innerWidth / 2, y: innerHeight / 2, seen: false };
  var ringPos = { x: pointer.x, y: pointer.y };
  if (finePointer) {
    cursor = document.createElement('div');
    cursor.className = 'cursor';
    ring = document.createElement('div');
    ring.className = 'cursor-ring';
    ring.innerHTML = '<span class="cursor-ring__label"></span>';
    label = ring.firstChild;
    cursor.setAttribute('aria-hidden', 'true');
    ring.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cursor);
    document.body.appendChild(ring);
    doc.classList.add('has-cursor');

    document.addEventListener('pointerover', function (e) {
      var t = e.target;
      if (!t.closest) return;
      var text = t.closest('input, textarea, select');
      var view = t.closest('[data-cursor]');
      var link = t.closest('a, button, summary, label, [role="button"]');
      ring.classList.toggle('is-view', !!view && !text);
      ring.classList.toggle('is-link', !!link && !view && !text);
      ring.classList.toggle('is-hidden', !!text);
      cursor.classList.toggle('is-hidden', !!text || !!view);
      if (view) label.textContent = view.getAttribute('data-cursor');
    });
    document.addEventListener('pointerdown', function () { ring.classList.add('is-down'); });
    document.addEventListener('pointerup', function () { ring.classList.remove('is-down'); });
    doc.addEventListener('mouseleave', function () { doc.classList.remove('cursor-ready'); });
    doc.addEventListener('mouseenter', function () { if (pointer.seen) doc.classList.add('cursor-ready'); });
  }

  // ---------- magnetic buttons ----------
  var MAGNETIC = '.ab-btn, .nav__cta, .nav__toggle, .ab-do__arrow, .fab';
  var magnets = [];
  var activeMagnet = null;
  function magnet(node) {
    for (var i = 0; i < magnets.length; i++) if (magnets[i].node === node) return magnets[i];
    var s = { node: node, x: 0, y: 0, tx: 0, ty: 0 };
    magnets.push(s);
    return s;
  }

  window.addEventListener('pointermove', function (e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    floatPos.tx = e.clientX;
    floatPos.ty = e.clientY;
    if (cursor && !pointer.seen) {
      pointer.seen = true;
      ringPos.x = pointer.x;
      ringPos.y = pointer.y;
      floatPos.x = e.clientX;
      floatPos.y = e.clientY;
      doc.classList.add('cursor-ready');
    }
    if (!finePointer || reduce) return;
    var node = e.target.closest ? e.target.closest(MAGNETIC) : null;
    if (activeMagnet && activeMagnet !== node) { var p = magnet(activeMagnet); p.tx = 0; p.ty = 0; }
    activeMagnet = node;
    if (node) {
      var r = node.getBoundingClientRect();
      var s = magnet(node);
      s.tx = (e.clientX - (r.left + r.width / 2)) * 0.3;
      s.ty = (e.clientY - (r.top + r.height / 2)) * 0.4;
    }
  }, { passive: true });

  // ---------- main loop ----------
  var vh = innerHeight;
  function frame() {
    var y = window.scrollY;

    // manifesto words light up between 85% and 35% of the viewport
    if (words.length) {
      var mr = manifesto.getBoundingClientRect();
      if (mr.bottom > 0 && mr.top < vh) {
        var p = clamp((vh * 0.85 - mr.top) / (mr.height + vh * 0.5), 0, 1);
        var lit = p * words.length;
        for (var i = 0; i < words.length; i++) {
          words[i].style.setProperty('--lit', clamp(lit - i, 0, 1).toFixed(2));
        }
      }
    }

    // process track
    if (proc && !procStatic) {
      var top = proc.getBoundingClientRect().top;
      var pp = procDist ? clamp(-top / procDist, 0, 1) : 0;
      procTrack.style.transform = 'translate3d(' + (-pp * procDist).toFixed(1) + 'px,0,0)';
      if (procFill) procFill.style.setProperty('--pp', pp.toFixed(3));
    }

    // parallax
    if (!reduce) {
      for (var k = 0; k < parallax.length; k++) {
        var it = parallax[k];
        var b = it.box.getBoundingClientRect();
        if (b.bottom < 0 || b.top > vh) continue;
        if (it.hero) {
          it.img.style.setProperty('--ab-py', (y * 0.08).toFixed(1) + 'px');
        } else {
          var c = (b.top + b.height / 2 - vh / 2) / vh; // -1..1 around centre
          it.img.style.setProperty('--ab-py', (-8 + c * -6).toFixed(2) + '%');
        }
      }
    }

    // cursor + trailing image + magnets
    if (cursor) {
      ringPos.x = lerp(ringPos.x, pointer.x, 0.18);
      ringPos.y = lerp(ringPos.y, pointer.y, 0.18);
      cursor.style.transform = 'translate3d(' + pointer.x + 'px,' + pointer.y + 'px,0)';
      ring.style.transform = 'translate3d(' + ringPos.x.toFixed(1) + 'px,' + ringPos.y.toFixed(1) + 'px,0)';
    }
    if (float && floatPos.on) {
      var dx = floatPos.tx - floatPos.x;
      floatPos.x = lerp(floatPos.x, floatPos.tx, 0.12);
      floatPos.y = lerp(floatPos.y, floatPos.ty, 0.12);
      var w = float.offsetWidth, h = float.offsetHeight;
      float.style.transform = 'translate3d(' + (floatPos.x - w / 2).toFixed(1) + 'px,' + (floatPos.y - h / 2).toFixed(1) + 'px,0) rotate(' + clamp(dx * 0.08, -12, 12).toFixed(2) + 'deg)';
    }
    for (var m = 0; m < magnets.length; m++) {
      var s = magnets[m];
      s.x = lerp(s.x, s.tx, 0.16);
      s.y = lerp(s.y, s.ty, 0.16);
      s.node.style.setProperty('--mx', s.x.toFixed(2) + 'px');
      s.node.style.setProperty('--my', s.y.toFixed(2) + 'px');
    }

    requestAnimationFrame(frame);
  }

  function onResize() {
    vh = innerHeight;
    measureProcess();
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('load', onResize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize);
  onResize();
  requestAnimationFrame(frame);
})();
