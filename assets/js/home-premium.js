// Home page premium layer (pairs with home-premium.css): hero intro
// choreography after the preloader, hero slide counter,
// custom cursor, magnetic buttons, hero mouse parallax, split-text and
// media reveals, gallery skew,
// auto-hiding nav and a page-exit curtain. Everything per-frame runs in a
// single rAF loop so the effects share one read of scroll/pointer state.
(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hero = document.getElementById('hero');

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function el(tag, cls, html) {
    var node = document.createElement(tag);
    node.className = cls;
    if (html) node.innerHTML = html;
    return node;
  }
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function onView(nodes, cls, options) {
    if (!('IntersectionObserver' in window)) {
      nodes.forEach(function (n) { n.classList.add(cls); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        // also settle anything already scrolled past, so it isn't revealed
        // late on the way back up
        if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) return;
        entry.target.classList.add(cls);
        io.unobserve(entry.target);
      });
    }, options || { threshold: 0.2 });
    nodes.forEach(function (n) { io.observe(n); });
  }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  // ---------- hero intro (waits for the preloader curtain) ----------

  function playIntro() {
    if (!doc.classList.contains('js-intro') || doc.classList.contains('intro-play')) return;
    doc.classList.add('intro-play');
    // release the intro hooks once everything has landed
    setTimeout(function () {
      doc.classList.remove('js-intro', 'intro-play');
    }, 3400);
  }

  if (doc.classList.contains('js-intro')) {
    var pre = document.getElementById('preloader');
    var CURTAIN_LEAD = 450; // start while the curtain is still lifting
    if (!pre || pre.style.display === 'none') {
      playIntro();
    } else if (pre.classList.contains('preloader--done')) {
      setTimeout(playIntro, CURTAIN_LEAD);
    } else {
      new MutationObserver(function (_, obs) {
        if (!pre.classList.contains('preloader--done')) return;
        obs.disconnect();
        setTimeout(playIntro, CURTAIN_LEAD);
      }).observe(pre, { attributes: true, attributeFilter: ['class'] });
    }
  }

  // ---------- hero meta: slide counter ----------

  var countEl = document.getElementById('heroCount');
  var countRole = document.getElementById('heroCountRole');
  var roleNames = ['Entrepreneur', 'Mentor', 'Content Creator', 'Web Developer'];
  var lastSlide = -1;
  function syncCount() {
    var m = hero && hero.className.match(/hero--s(\d)/);
    if (!m || !countEl) return;
    var i = parseInt(m[1], 10) - 1;
    if (i === lastSlide) return;
    var first = lastSlide === -1;
    lastSlide = i;
    countEl.innerHTML = '<span class="' + (first ? '' : 'hero__count-roll') + '">0' + (i + 1) + '</span>';
    if (countRole) countRole.textContent = roleNames[i];
  }
  if (hero) {
    syncCount();
    new MutationObserver(syncCount).observe(hero, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- split-text headings ----------

  function split(node, mode, offset) {
    if (node.getAttribute('data-split')) return;
    node.setAttribute('data-split', mode);
    var text = node.textContent.trim().replace(/\s+/g, ' ');
    var units = mode === 'chars' ? text.split('') : text.split(' ');
    var html = units.map(function (u, i) {
      var content = u === ' ' ? '&nbsp;' : escapeHtml(u);
      return '<span class="split-mask"><span class="split-item" style="--i:' + (i + (offset || 0)) + '">' + content + '</span></span>';
    }).join(mode === 'chars' ? '' : ' ');
    if (mode === 'chars') {
      node.innerHTML = '<span class="sr-only">' + escapeHtml(text) + '</span><span aria-hidden="true">' + html + '</span>';
    } else {
      node.innerHTML = html;
    }
  }

  if (!reduce) {
    var splitTargets = [];
    all('.ventures__title, .faq__title').forEach(function (n) {
      split(n, 'words');
      splitTargets.push(n);
    });
    onView(splitTargets, 'is-split-in', { threshold: 0.3 });

    // ---------- media reveals ----------
    // observe the unclipped parent: a target fully hidden by its own
    // clip-path counts as zero-area and would never report intersecting
    var media = all('.about__photo, .venture__frame, .works-gallery__img');
    media.forEach(function (n) { n.classList.add('media-reveal'); });
    if ('IntersectionObserver' in window) {
      var mediaIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) return;
          entry.target._revealMedia.classList.add('is-in');
          mediaIO.unobserve(entry.target);
        });
      }, { threshold: 0.15 });
      media.forEach(function (n) {
        n.parentElement._revealMedia = n;
        mediaIO.observe(n.parentElement);
      });
    } else {
      media.forEach(function (n) { n.classList.add('is-in'); });
    }
  }

  // ---------- about: intro stage continuing out of the hero ----------
  // the stage is sticky inside .about__intro; progress p (0..1) across its
  // pinned scroll grows the accent circle (--r, px) from the bottom centre,
  // and the circle colour follows the hero's active slide accent

  var about = document.getElementById('about');
  var aboutIntro = about && about.querySelector('.about__intro');
  var aboutP = -1;
  var aboutHalfDiag = 0;
  function measureAbout() {
    aboutHalfDiag = Math.hypot(window.innerWidth / 2, window.innerHeight) + 40;
    aboutP = -1; // force a redraw at the new size
  }
  if (aboutIntro) {
    measureAbout();
    window.addEventListener('resize', measureAbout);
    if (reduce) {
      about.style.setProperty('--p', 1);
      about.style.setProperty('--r', aboutHalfDiag + 'px');
    }
  }

  function syncAboutAccent() {
    if (!about || !hero) return;
    var accent = getComputedStyle(hero).getPropertyValue('--accent').trim();
    if (accent) about.style.setProperty('--about-accent', accent);
  }
  if (about && hero) {
    syncAboutAccent();
    new MutationObserver(syncAboutAccent).observe(hero, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- ventures: palette morph, ghost-name drift, photo parallax ----------

  var ventures = document.querySelector('.ventures');
  var ventureItems = ventures ? all('.venture').map(function (v) {
    var track = v.querySelector('.venture__ghost-track');
    return {
      node: v,
      theme: v.getAttribute('data-theme') || 'light',
      track: track,
      dir: track ? parseFloat(track.getAttribute('data-dir')) || 1 : 1,
      img: v.querySelector('.venture__frame img')
    };
  }) : [];
  var venturesVisible = !!ventures && !('IntersectionObserver' in window);
  if (ventures && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      venturesVisible = entries[0].isIntersecting;
      scrollDirty = true; // may report after scrolling stopped
    }).observe(ventures);
  }

  // ---------- custom cursor ----------

  var cursor = null;
  var ring = null;
  var ringLabel = null;
  var pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, seen: false };
  var ringPos = { x: pointer.x, y: pointer.y };

  if (finePointer) {
    cursor = el('div', 'cursor');
    ring = el('div', 'cursor-ring', '<span class="cursor-ring__label"></span>');
    cursor.setAttribute('aria-hidden', 'true');
    ring.setAttribute('aria-hidden', 'true');
    ringLabel = ring.firstChild;
    document.body.appendChild(cursor);
    document.body.appendChild(ring);
    doc.classList.add('has-cursor');

    document.addEventListener('pointerover', function (e) {
      var t = e.target;
      if (!t.closest) return;
      var text = t.closest('input, textarea, select');
      var view = t.closest('.works-gallery__img, .social__card, .venture__frame');
      var link = t.closest('a, button, summary, label, [role="button"]');
      ring.classList.toggle('is-view', !!view && !text);
      ring.classList.toggle('is-link', !!link && !view && !text);
      ring.classList.toggle('is-hidden', !!text);
      cursor.classList.toggle('is-hidden', !!text || !!view);
      if (view) ringLabel.textContent = view.matches('.social__card, .venture__frame') ? 'Visit' : 'View';
    });
    document.addEventListener('pointerdown', function () { ring.classList.add('is-down'); });
    document.addEventListener('pointerup', function () { ring.classList.remove('is-down'); });
    document.documentElement.addEventListener('mouseleave', function () { doc.classList.remove('cursor-ready'); });
    document.documentElement.addEventListener('mouseenter', function () { if (pointer.seen) doc.classList.add('cursor-ready'); });
  }

  // ---------- magnetic buttons ----------

  var MAGNETIC = '.nav__cta, .nav__toggle, .hero__cta, .venture__cta, .contact__submit, .works-gallery__cta, .about__mail, .fab';
  var magnets = [];
  var activeMagnet = null;
  function magnetState(node) {
    for (var i = 0; i < magnets.length; i++) if (magnets[i].node === node) return magnets[i];
    var s = { node: node, x: 0, y: 0, tx: 0, ty: 0 };
    magnets.push(s);
    return s;
  }

  window.addEventListener('pointermove', function (e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (!pointer.seen && cursor) {
      pointer.seen = true;
      ringPos.x = pointer.x;
      ringPos.y = pointer.y;
      doc.classList.add('cursor-ready');
    }
    if (!finePointer || reduce) return;

    var node = e.target.closest ? e.target.closest(MAGNETIC) : null;
    if (activeMagnet && activeMagnet !== node) {
      var prev = magnetState(activeMagnet);
      prev.tx = 0;
      prev.ty = 0;
    }
    activeMagnet = node;
    if (node) {
      var r = node.getBoundingClientRect();
      var s = magnetState(node);
      s.tx = (e.clientX - (r.left + r.width / 2)) * 0.3;
      s.ty = (e.clientY - (r.top + r.height / 2)) * 0.4;
    }
  }, { passive: true });

  // ---------- hero parallax layers ----------

  var parallax = (finePointer && !reduce && hero) ? [
    ['.hero__grid', -10],
    ['.hero__deco', -26],
    ['.hero__bgtext', -14],
    ['.hero__circle', 16],
    ['.hero__photo-wrap', 26],
    ['.hero__roleicons', 42]
  ].map(function (p) {
    return { node: hero.querySelector(p[0]), depth: p[1] };
  }).filter(function (p) { return p.node; }) : [];
  var par = { x: 0, y: 0 };

  // ---------- gallery skew + progress ----------

  var gallery = document.getElementById('worksGallery');
  var galleryTrack = document.getElementById('worksGalleryTrack');
  var galleryBar = document.getElementById('worksGalleryProgress');

  // ---------- auto-hiding nav ----------

  var nav = null;
  var navRefY = window.scrollY;

  // ---------- main loop ----------

  var lastY = window.scrollY;
  var velocity = 0;
  var lastTime = performance.now();
  var lastSkew = 0;
  var lastBar = -1;
  var scrollDirty = true; // forces one scroll-driven pass (first frame, resize)
  window.addEventListener('resize', function () { scrollDirty = true; });

  function frame(now) {
    var dt = Math.min(64, now - lastTime) / 16.67;
    lastTime = now;
    var y = window.scrollY;
    var vh = window.innerHeight;
    velocity = lerp(velocity, y - lastY, 0.12);
    var moved = y !== lastY || scrollDirty;
    lastY = y;
    scrollDirty = false;

    // ---- reads: measure everything before any style write below, so the
    // browser lays out once per frame instead of once per measured element
    var ir = (moved && aboutIntro && !reduce) ? aboutIntro.getBoundingClientRect() : null;
    var vRects = null;
    if (moved && venturesVisible) {
      vRects = [];
      for (var vr0 = 0; vr0 < ventureItems.length; vr0++) vRects.push(ventureItems[vr0].node.getBoundingClientRect());
    }
    var gRect = (gallery && galleryTrack) ? gallery.getBoundingClientRect() : null;
    var gTravel = gRect && moved ? gallery.offsetHeight - vh : 0;

    // ---- writes

    // cursor
    if (cursor && pointer.seen) {
      ringPos.x = lerp(ringPos.x, pointer.x, 0.2 * dt);
      ringPos.y = lerp(ringPos.y, pointer.y, 0.2 * dt);
      cursor.style.transform = 'translate3d(' + pointer.x + 'px,' + pointer.y + 'px,0)';
      ring.style.transform = 'translate3d(' + ringPos.x + 'px,' + ringPos.y + 'px,0)';
    }

    // magnets
    for (var i = magnets.length - 1; i >= 0; i--) {
      var m = magnets[i];
      m.x = lerp(m.x, m.tx, 0.18 * dt);
      m.y = lerp(m.y, m.ty, 0.18 * dt);
      var settled = m.tx === 0 && m.ty === 0 && Math.abs(m.x) < 0.05 && Math.abs(m.y) < 0.05;
      if (settled) {
        m.node.style.removeProperty('--mx');
        m.node.style.removeProperty('--my');
        magnets.splice(i, 1);
      } else {
        m.node.style.setProperty('--mx', m.x.toFixed(2) + 'px');
        m.node.style.setProperty('--my', m.y.toFixed(2) + 'px');
      }
    }

    // hero parallax (only while the hero is on screen)
    if (parallax.length && y < vh) {
      par.x = lerp(par.x, pointer.x / window.innerWidth - 0.5, 0.07 * dt);
      par.y = lerp(par.y, pointer.y / vh - 0.5, 0.07 * dt);
      for (var p = 0; p < parallax.length; p++) {
        var d = parallax[p].depth;
        parallax[p].node.style.translate = (par.x * d).toFixed(2) + 'px ' + (par.y * d).toFixed(2) + 'px';
      }
    }

    // about intro stage: circle floods in over the first ~35% of the pin,
    // the type keeps drifting until the cream panel has covered the stage
    if (ir) {
      if (ir.top < vh && ir.bottom > 0) {
        var ip = clamp(-ir.top / Math.max(1, ir.height - vh), 0, 1);
        if (Math.abs(ip - aboutP) > 0.0005) {
          aboutP = ip;
          var grow = clamp(ip / 0.35, 0, 1);
          grow = grow < 0.5 ? 4 * grow * grow * grow : 1 - Math.pow(-2 * grow + 2, 3) / 2;
          about.style.setProperty('--p', ip.toFixed(4));
          about.style.setProperty('--r', (grow * aboutHalfDiag).toFixed(1) + 'px');
        }
      }
    }

    var skew = reduce ? 0 : clamp(velocity * 0.12, -5, 5);

    // ventures: whichever chapter crosses mid-viewport sets the palette;
    // ghost names drift opposite ways and photos parallax inside their frames
    if (vRects) {
      var theme = 'light';
      for (var v = 0; v < ventureItems.length; v++) {
        var vi = ventureItems[v];
        var vr = vRects[v];
        // later chapters win, so the dark palette holds until PRception has nearly left
        if (vr.top < vh * 0.55 && vr.bottom > vh * 0.2) theme = vi.theme;
        if (reduce || vr.bottom < 0 || vr.top > vh) continue;
        var vp = clamp((vh - vr.top) / (vh + vr.height), 0, 1) - 0.5;
        if (vi.track) vi.track.style.transform = 'translate3d(calc(-50% + ' + (vp * -40 * vi.dir).toFixed(2) + 'vw),0,0)';
        if (vi.img) vi.img.style.translate = '0 ' + (vp * -12).toFixed(2) + '%';
      }
      if (ventures.getAttribute('data-theme') !== theme) ventures.setAttribute('data-theme', theme);
    }

    // gallery skew + progress
    if (gRect) {
      var rect = gRect;
      if (rect.top < vh && rect.bottom > 0) {
        if (moved && galleryBar) {
          var bar = gTravel > 0 ? clamp(-rect.top / gTravel, 0, 1) : 0;
          if (bar !== lastBar) {
            lastBar = bar;
            galleryBar.style.transform = 'scaleX(' + bar.toFixed(4) + ')';
          }
        }
        if (Math.abs(skew - lastSkew) > 0.01) {
          galleryTrack.style.setProperty('--skew', (-skew).toFixed(2) + 'deg');
          lastSkew = skew;
        }
      }
    }

    // auto-hide nav on scroll down, bring it back on scroll up
    if (!nav) nav = document.querySelector('.nav');
    if (nav) {
      var delta = y - navRefY;
      if (document.body.classList.contains('menu-open') || y < 240) {
        nav.classList.remove('nav--hidden');
        navRefY = y;
      } else if (delta > 8) {
        nav.classList.add('nav--hidden');
        navRefY = y;
      } else if (delta < -8) {
        nav.classList.remove('nav--hidden');
        navRefY = y;
      }
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- page-exit curtain for links to other pages ----------

  var curtain = el('div', 'curtain',
    '<span class="curtain__panel curtain__panel--lilac"></span>' +
    '<span class="curtain__panel curtain__panel--gold"></span>' +
    '<span class="curtain__panel curtain__panel--pink"></span>' +
    '<span class="curtain__panel curtain__panel--orange"></span>' +
    '<span class="curtain__panel curtain__panel--cream"><span class="curtain__label"></span></span>');
  curtain.setAttribute('aria-hidden', 'true');
  document.body.appendChild(curtain);
  var curtainLabel = curtain.querySelector('.curtain__label');

  function normalisePath(path) { return path.replace(/index\.html$/, ''); }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest ? e.target.closest('a[href]') : null;
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    var url;
    try { url = new URL(link.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (normalisePath(url.pathname) === normalisePath(location.pathname)) return; // in-page links

    e.preventDefault();
    var segment = url.pathname.split('/').filter(Boolean)[0] || 'home';
    curtainLabel.textContent = segment.replace(/[-_]/g, ' ');
    curtain.classList.add('is-active');
    if (window.lenis) window.lenis.stop();
    setTimeout(function () { location.href = url.href; }, reduce ? 150 : 1000);
  });

  // coming back via the back button restores this page from bfcache with
  // the curtain still down; lift it instantly
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    curtain.classList.add('curtain--instant');
    curtain.classList.remove('is-active');
    if (window.lenis) window.lenis.start();
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { curtain.classList.remove('curtain--instant'); });
    });
  });
})();
