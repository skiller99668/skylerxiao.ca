/* ============================================================
   The roll

   The page is one long sheet of paper, still rolled up at the
   bottom. On the first visit, and on every reload, it unrolls down
   the window; after that the roll rests along the bottom edge and
   pays out as you scroll, until the sheet runs out and lies flat.

   It is worked out rather than faked:

   - The radius comes from how much sheet is still wound on it, so
     it is fat at the top of the page and thin by the bottom.
   - It rolls without slipping. Every row of pixels on the cylinder
     is looked up by arc length (radius x angle) in one long strip
     of paper, so the surface turns exactly as far as the page moves.

   Two fixed layers do it: .under hides whatever has not been
   unrolled yet, and the canvas draws the cylinder over its edge.
   The page itself is never clipped or moved, so links, find-in-page
   and screen readers see an ordinary document.

   On a phone (see phone.css) the same roll does the first unroll,
   slimming down as it goes, and then moves out of its fixed layer
   into a sticky strip at the end of the sheet. The browser holds it
   on the bottom edge from there, so nothing has to chase the scroll
   or the toolbar; this file only keeps the paper on it turning.

   Enhancement only. Without this file, or with reduced motion on,
   the sheet is simply flat.
   ============================================================ */
(function () {
  var root = document.documentElement;
  var sheet = document.querySelector('.sheet');
  var first = root.classList.contains('rolled-up');   // set in <head>, before first paint
  clearTimeout(window.rollFailsafe);
  function flat() { root.classList.remove('rolled-up'); }

  if (!sheet || !window.requestAnimationFrame) return flat();
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return flat();

  var under = document.createElement('div'), cv = document.createElement('canvas'), g = cv.getContext && cv.getContext('2d');
  if (!g) return flat();
  under.className = 'under'; cv.className = 'roll';
  [under, cv].forEach(function (el) { el.setAttribute('aria-hidden', 'true'); el.style.visibility = 'hidden'; document.body.appendChild(el); });

  var phone = window.phoneView || { matches: false };
  var CORE = 11;         // px, radius of the last tight turn
  var PAD = 34;          // px of canvas above and below, for the shadow
  var STRIP = 1100;      // px, length of the paper strip before it repeats
  var GAP = 5;           // px between the roll and the bottom of the window
  var SWELL = 12;        // px, how much fatter a phone's roll is before it unrolls

  var vw = 0, vh = 0, dpr = 1, fat = 40, half = 74, side = 0, end = 0, total = 1;
  var paper = null, label = null, labelAt = -9999, busy = false, frame = 0;
  var small = false, swell = 0, dock = null;    // phones only
  var grab = null;                             // with a mouse: the part you can click

  /* ── The outside of the sheet ──────────────────────────────
     Bare paper, with the drawing just showing through from the
     other side. Seeded, so it is the same sheet every time. */
  function makePaper() {
    var seed = 77, w = Math.min(vw, 1800), c = document.createElement('canvas'), x = c.getContext('2d'), i, q;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    c.width = w; c.height = STRIP;
    x.fillStyle = '#d6d6ca'; x.fillRect(0, 0, w, STRIP);

    /* tooth: short flecks only. Long streaks turn paper into brushed steel. */
    for (i = 0; i < w * 6; i++) {
      x.fillStyle = r() > 0.5 ? 'rgba(255,255,248,.16)' : 'rgba(70,84,84,.07)';
      x.fillRect(r() * w, r() * STRIP, 1 + r() * 2.5, 1 + r() * 1.5);
    }
    /* blue that has soaked through */
    for (i = 0; i < 40; i++) {
      var bx = r() * w, by = 160 + r() * (STRIP - 320), br = 50 + r() * 110, stain = x.createRadialGradient(bx, by, 0, bx, by, br);
      stain.addColorStop(0, 'rgba(44,92,136,' + (0.03 + r() * 0.07) + ')'); stain.addColorStop(1, 'rgba(44,92,136,0)');
      x.fillStyle = stain; x.fillRect(bx - br, by - br, br * 2, br * 2);
    }
    /* the line work, faintly */
    x.lineWidth = 1.3;
    for (i = 0; i < Math.max(24, w / 20); i++) {
      var px = r() * w, py = 60 + r() * (STRIP - 190), s = 18 + r() * 60, k = r();
      x.strokeStyle = 'rgba(38,78,118,' + (0.15 + r() * 0.15) + ')'; x.setLineDash(r() > 0.7 ? [7, 5] : []); x.beginPath();
      if (k < 0.3) x.rect(px, py, s * 2.4, s * 0.8);
      else if (k < 0.5) { x.arc(px, py, s * 0.6, 0, 7); x.moveTo(px - s, py); x.lineTo(px + s, py); }
      else if (k < 0.8) { x.moveTo(px, py); x.lineTo(px + s * 4, py + (r() - 0.5) * 30); }
      else for (q = 0; q < 4; q++) { x.moveTo(px, py + q * 10); x.lineTo(px + 40 + r() * 70, py + q * 10); }
      x.stroke();
    }
    return c;
  }

  /* The title, lettered on the outside, so you know which roll to take off
     the shelf. Only seen before the first unroll. */
  function makeLabel() {
    var k = Math.min(1, vw / 620), c = document.createElement('canvas'), x = c.getContext('2d');
    c.w = 560 * k; c.h = 58 * k; c.width = Math.round(c.w * 2); c.height = Math.round(c.h * 2);
    x.scale(2 * k, 2 * k); x.fillStyle = '#1d4470'; x.textAlign = 'center';
    x.font = '28px "Short Stack"'; x.fillText('SKYLER XIAO', 280, 27);
    x.font = '16px "Short Stack"'; x.fillText('PORTFOLIO  ·  SHEET 1 OF 1  ·  2026', 280, 51);
    return c;
  }

  /* ── Geometry ──────────────────────────────────────────── */
  function radius(left) {                      // left = px of sheet still wound up
    if (left <= 0) return 0;
    var k = (fat * fat - CORE * CORE) / total;
    return Math.sqrt(CORE * CORE + k * Math.min(left, total)) * Math.min(1, left / (6.283 * CORE));
  }
  function thick(left) {                       // the same, with a phone's extra turns still on it
    var r = radius(left);
    return r + swell * Math.min(1, r / CORE);
  }
  function rest() {                            // where the roll's centre sits, in the window
    var r = 0;
    for (var i = 0; i < 6; i++) r = radius(end - (scrollY + vh - r - GAP));
    return vh - r - GAP;
  }
  function measure() {
    var w = root.clientWidth, box = sheet.getBoundingClientRect(), wide = w !== vw;
    vw = w; vh = window.innerHeight; side = box.left; end = box.bottom + scrollY; total = Math.max(1, end - vh);
    var was = fat; small = phone.matches;
    fat = small ? 13 : Math.min(vw < 720 ? 25 : 40, vh * 0.055);
    CORE = small ? 6 : 11; GAP = small ? 0 : 5;
    /* what everything else must keep clear of, for scroll-padding and the projects */
    root.style.setProperty('--roll', Math.ceil(end > vh + 8 ? fat * 2 + GAP + 6 : 0) + 'px');
    if (!wide && was === fat && paper) return;  // a phone's address bar sliding away: nothing to repaint
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fit();
    if (wide || !paper) paper = makePaper();
  }

  function fit() {
    half = fat + PAD + (small && busy ? SWELL : 0);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(half * 2 * dpr);
    cv.style.height = half * 2 + 'px';
  }
  /* Where the canvas lives once it is at rest: the fixed layer on a desktop,
     the sticky strip on a phone. */
  function settle() {
    if (small && !dock) {
      dock = document.createElement('div'); dock.className = 'roll-dock'; dock.setAttribute('aria-hidden', 'true');
      dock.appendChild(cv); sheet.appendChild(dock); under.style.display = 'none';
    } else if (!small && dock) {
      document.body.appendChild(cv); dock.remove(); dock = null; under.style.display = '';
    }
  }

  /* ── Drawing ───────────────────────────────────────────── */
  function draw(y) {                           // y = centre of the roll, in the window
    var c = scrollY + y, r = thick(end - c), hide;
    hide = r < 0.6 ? 'hidden' : 'visible';
    if (cv.style.visibility !== hide) cv.style.visibility = under.style.visibility = hide;
    if (grab) { grab.style.visibility = hide; grab.style.height = 2 * r + 'px'; grab.style.transform = 'translateY(' + (y - r).toFixed(2) + 'px)'; }
    if (r < 0.6) return;

    /* Both layers hang off the bottom of the window in CSS and are lifted from
       there, so when a phone's toolbar slides they follow it on their own. */
    under.style.transform = 'translateY(' + (y - vh).toFixed(2) + 'px)';
    cv.style.transform = 'translateY(' + (dock ? half - r : y - vh + half).toFixed(2) + 'px)';

    var W = cv.width, mid = half * dpr, R = r * dpr, l = (side - 3) * dpr, w = W - 2 * l, fade, i;
    g.clearRect(0, 0, W, cv.height);

    /* shadow: tight where it meets the sheet, softer on the desk */
    fade = g.createLinearGradient(0, mid - R - 20 * dpr, 0, mid - R);
    fade.addColorStop(0, 'rgba(4,14,26,0)'); fade.addColorStop(1, 'rgba(4,14,26,.6)');
    g.fillStyle = fade; g.fillRect(side * dpr, mid - R - 20 * dpr, W - 2 * side * dpr, 20 * dpr);
    fade = g.createLinearGradient(0, mid + R, 0, mid + R + 30 * dpr);
    fade.addColorStop(0, 'rgba(0,0,0,.7)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(l, mid + R - 1, w, 30 * dpr);

    /* the cylinder, a strip at a time */
    var step = dpr > 1 ? 2 : 1, lw = label ? label.w * dpr : 0;
    for (i = -Math.floor(R); i < R; i += step) {
      var u = Math.max(-1, Math.min(1, (i + step / 2) / R));
      var p = c + r * (Math.PI - Math.asin(u));                 // how far along the sheet this row is
      var row = Math.min(STRIP - 1, ((STRIP - (p % STRIP)) + STRIP) % STRIP);
      g.drawImage(paper, 0, row, paper.width, 1, l, mid + i, w, step);
      if (label) {
        var q = labelAt - p + label.h / 2;
        if (q >= 0 && q < label.h - 1) g.drawImage(label, 0, q * 2, label.width, 1, (W - lw) / 2, mid + i, lw, step);
      }
    }

    /* form: lit from above, turning away hard at the near edge */
    fade = g.createLinearGradient(0, mid - R, 0, mid + R);
    [[0, 'rgba(24,38,52,.5)'], [0.07, 'rgba(24,38,52,.26)'], [0.24, 'rgba(24,38,52,.05)'], [0.36, 'rgba(255,255,248,.12)'],
     [0.52, 'rgba(24,38,52,.08)'], [0.74, 'rgba(20,32,46,.32)'], [0.92, 'rgba(14,24,36,.62)'], [1, 'rgba(8,16,26,.8)']
    ].forEach(function (s) { fade.addColorStop(s[0], s[1]); });
    g.fillStyle = fade; g.fillRect(l, mid - R, w, R * 2);

    /* the cut ends: turns of paper that never quite line up */
    g.lineWidth = dpr;
    for (i = 1; i < 5; i++) {
      g.strokeStyle = 'rgba(16,36,58,' + (0.5 - i * 0.09) + ')';
      [l + i * 2.6 * dpr, W - l - i * 2.2 * dpr].forEach(function (x) {
        g.beginPath(); g.moveTo(x, mid - R * (1 - i * 0.03)); g.lineTo(x + (i % 2 ? dpr : -dpr), mid + R * (1 - i * 0.03)); g.stroke();
      });
    }
  }
  function tick() {
    if (frame || busy || !paper) return;
    frame = requestAnimationFrame(function () { frame = 0; if (!busy) draw(rest()); });
  }

  /* ── The first unroll ──────────────────────────────────── */
  function unroll() {
    var HOLD = 600, RUN = 2200;                // ms: read the label, then let go
    var from = Math.max(fat + 24, vh * 0.2), at = 0, last = 0, speed = 1;
    busy = true; label = makeLabel();
    if (small) { swell = SWELL; fit(); }
    /* A reload can put you back partway down the page, and the browser may only
       get round to that after we have started, so the label is placed again on
       every frame until the roll moves. Near the end of the sheet the roll is
       too thin to read, so it goes without. */
    function placeLabel() {
      var r = thick(end - from - scrollY);
      labelAt = r * 2 < label.h ? -9999 : from + scrollY + r * Math.PI;
    }
    placeLabel(); draw(from); flat();
    try { sessionStorage.setItem('unrolled', '1'); } catch (e) {}

    /* Anyone already trying to use the page gets it five times faster. */
    function hurry() { speed = 5; }
    ['wheel', 'keydown', 'pointerdown', 'touchstart'].forEach(function (e) { addEventListener(e, hurry, { once: true, passive: true }); });

    requestAnimationFrame(function step(t) {
      at += last ? Math.min(120, t - last) * speed : 0; last = t;
      var k = Math.max(0, Math.min(1, (at - HOLD) / RUN));
      if (!k) placeLabel();
      /* a push, a run, then it settles back a touch against its own curl */
      var e = k < 0.5 ? 4.2 * Math.pow(k, 3) : 1 - Math.pow(1 - k, 2.6) * 2.88;
      var back = k > 0.72 ? Math.sin((k - 0.72) / 0.28 * Math.PI) * 7 : 0;
      e = Math.max(0, Math.min(1, e));
      swell = small ? SWELL * (1 - e) : 0;
      draw(from + (rest() - from) * e - back);
      if (k < 1) return requestAnimationFrame(step);
      busy = false; label = null; swell = 0; fit(); settle(); draw(rest());
    });
  }

  function begin() {
    measure();
    if (first) unroll(); else { flat(); settle(); draw(rest()); }

    addEventListener('scroll', tick, { passive: true });
    addEventListener('resize', function () { measure(); if (!busy) settle(); tick(); }, { passive: true });
    /* entries opening, projects taking their scroll room, fonts landing */
    if (window.ResizeObserver) new ResizeObserver(function () { measure(); tick(); }).observe(sheet);

    /* With a mouse, a click on the roll gives it a push. Not on touch: it lies
       right where a thumb rests. The canvas is taller than the roll (shadows),
       so a strip exactly its size takes the clicks and nothing near it is blocked. */
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      grab = document.createElement('div'); grab.className = 'roll-grab'; grab.setAttribute('aria-hidden', 'true');
      grab.addEventListener('click', function () { scrollBy({ top: vh * 0.7, behavior: 'smooth' }); });
      document.body.appendChild(grab);
      if (!busy) draw(rest());
    }
  }

  /* The label needs its lettering, but not for long. */
  if (first && document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('28px "Short Stack"'), new Promise(function (ok) { setTimeout(ok, 900); })]).then(begin, begin);
  } else begin();
})();
