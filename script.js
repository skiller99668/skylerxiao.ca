/* ============================================================
   Nav — active link tracking

   Both features below derive their targets from `.section`
   elements, so adding a section to index.html needs no change
   here beyond a matching nav link.
   ============================================================ */
(function initNav() {
  var sections = document.querySelectorAll('.section');
  var links = document.querySelectorAll('.nav-link');
  if (!sections.length || !links.length) return;

  var linkFor = {};
  links.forEach(function (link) {
    linkFor[link.getAttribute('href').slice(1)] = link;
  });

  function setActive(id) {
    links.forEach(function (link) {
      link.classList.toggle('active', link === linkFor[id]);
    });
  }

  if (!('IntersectionObserver' in window)) return;

  /* Track which sections are on screen and light up the lowest one.
     A Set keeps this correct when several are visible at once — the
     old approach read offsetTop for every section on every frame. */
  var onScreen = new Set();

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else onScreen.delete(entry.target);
    });

    var latest = null;
    onScreen.forEach(function (section) {
      if (!latest || section.offsetTop > latest.offsetTop) latest = section;
    });
    setActive(latest && latest.id);   // none lit while the hero is up
  }, {
    // Only count a section once it reaches the upper part of the viewport.
    rootMargin: '-74px 0px -64% 0px',
    threshold: 0
  });

  sections.forEach(function (section) { observer.observe(section); });

  // Clicking a nav link should light it immediately, ahead of the scroll.
  links.forEach(function (link) {
    link.addEventListener('click', function () {
      setActive(link.getAttribute('href').slice(1));
    });
  });
})();

/* ============================================================
   Hover preview

   Any element with data-preview shows that image on hover,
   following the cursor — project rows, inline links, anything.
   Enhancement only: without it those elements behave normally.
   ============================================================ */
(function initPreview() {
  var rows = document.querySelectorAll('[data-preview]');
  if (!rows.length) return;

  // Touch and coarse pointers never hover, and reduced-motion users
  // shouldn't get something chasing the cursor.
  if (!window.matchMedia) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var img = document.createElement('img');
  img.className = 'project-preview';
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  document.body.appendChild(img);

  var current = null;
  var frame = null;
  var pending = { x: 0, y: 0 };

  function place() {
    frame = null;
    var pad = 14;
    var w = img.offsetWidth || 268;
    var h = img.offsetHeight || 168;
    // Keep the card fully on screen, and to the cursor's right when it fits.
    var x = pending.x + w / 2 + 28;
    if (x + w / 2 > window.innerWidth - pad) x = pending.x - w / 2 - 28;
    var y = Math.min(
      Math.max(pending.y, h / 2 + pad),
      window.innerHeight - h / 2 - pad
    );
    img.style.setProperty('--x', (x - w / 2) + 'px');
    img.style.setProperty('--y', (y - h / 2) + 'px');
  }

  function onMove(e) {
    pending.x = e.clientX;
    pending.y = e.clientY;
    if (!frame) frame = window.requestAnimationFrame(place);
  }

  rows.forEach(function (row) {
    row.addEventListener('mouseenter', function (e) {
      var src = row.getAttribute('data-preview');
      if (!src) return;
      if (current !== src) {
        img.src = src;
        current = src;
      }
      pending.x = e.clientX;
      pending.y = e.clientY;
      place();
      img.classList.add('on');
    });

    row.addEventListener('mousemove', onMove, { passive: true });

    row.addEventListener('mouseleave', function () {
      img.classList.remove('on');
    });
  });

  // A missing or not-yet-added screenshot should show nothing, not a broken icon.
  img.addEventListener('error', function () { img.classList.remove('on'); });

  // Don't leave the card floating over the page while scrolling away.
  window.addEventListener('scroll', function () {
    if (img.classList.contains('on')) img.classList.remove('on');
  }, { passive: true });
})();

/* ============================================================
   Reels — a video, or a video and some photos, where a drawing
   would otherwise go

   <div class="reel" aria-label="…"><div class="reel-track">
     <video src poster data-length="1:38" preload="none" playsinline controls>
     <img src alt data-note="…">
     <a href="https://youtu.be/…" data-youtube="ID"><img></a>
   </div></div>

   It plays where it is. The arrows slide between the parts, and the
   corner button makes it bigger; clicking off it puts it back.

   The box is a <dialog> that is also visible when closed. Opening
   one lifts it above the page without moving it in the document,
   so a video that is playing carries on, in both directions.

   With no JavaScript it is a strip that scrolls sideways, with the
   browser's own controls, and the YouTube one is a plain link.
   ============================================================ */
(function initReels() {
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ICON = {
    play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="3"/>',
    prev: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    muted: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9.5l5 5M20.5 9.5l-5 5"/>',
    grow: '<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5 13.5 10.5M4.5 19.5l6-6"/>',
    shrink: '<path d="M19.5 10H14V4.5M4.5 14H10v5.5M14 10l5.5-5.5M10 14l-5.5 5.5"/>'
  };
  var pausers = [];

  function make(tag, name, parent) {
    var el = document.createElement(tag);
    el.className = name;
    if (parent) parent.appendChild(el);
    return el;
  }
  function face(b, icon, label) {
    if (b.getAttribute('data-icon') === icon) return;
    b.setAttribute('data-icon', icon);
    b.setAttribute('aria-label', label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[icon] + '</svg>';
  }
  function button(name, icon, label, parent, act) {
    var b = make('button', 'reel-btn ' + name, parent);
    b.type = 'button';
    face(b, icon, label);
    b.addEventListener('click', act);
    return b;
  }
  function clock(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }

  [].forEach.call(document.querySelectorAll('.reel'), function (reel) {
    var track = reel.querySelector('.reel-track');
    var video = track.querySelector('video'), tube = track.querySelector('[data-youtube]'), frame = null;
    var at = 0, width = 0, watch = 0;

    var box = make('dialog', 'reel-box'), stage = make('div', 'reel-stage', box), bar = make('div', 'reel-bar', box);
    box.setAttribute('aria-label', reel.getAttribute('aria-label') || '');
    box.setAttribute('role', 'group');

    /* Each part gets a slide to itself, with room for a play button on top. */
    var slides = [].map.call(track.children, function (part) {
      var slide = make('div', 'reel-slide');
      track.replaceChild(slide, part);
      slide.appendChild(part);
      return slide;
    });
    reel.appendChild(box);
    stage.appendChild(track);

    /* ── Getting about ── */
    function big() { return box.matches(':modal'); }
    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({ left: i * track.clientWidth, behavior: calm ? 'auto' : 'smooth' });
      show(i);
    }
    function show(i) {
      var had = document.activeElement;
      at = i;
      slides.forEach(function (s, n) { s.inert = n !== at; });
      prev.hidden = at === 0;
      next.hidden = at === slides.length - 1;
      if (had === prev && prev.hidden) next.focus();
      if (had === next && next.hidden) prev.focus();
      if (video && !slides[at].contains(video)) video.pause();
      bar.classList.toggle('has-video', !!video && slides[at].contains(video));
      note.textContent = slides[at].firstElementChild.getAttribute('data-note') || '';
    }
    var prev = button('reel-go reel-prev', 'prev', 'Previous', stage, function () { go(at - 1); });
    var next = button('reel-go reel-next', 'next', 'Next', stage, function () { go(at + 1); });

    /* ── Playing ── */
    var play, seek, time, sound;
    function toggle() { if (video.paused) video.play(); else video.pause(); }
    function pause() {
      if (video) video.pause();
      if (frame) frame.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
    }
    /* Stops once it can no longer be seen: scrolled away, its project closed,
       or, on a phone, the next sheet slid over it. */
    function lookOut() {
      if (big()) return;
      var r = stage.getBoundingClientRect(), seen = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!seen || !reel.contains(seen)) pause();
    }
    function started() {
      pausers.forEach(function (stop) { if (stop !== pause) stop(); });
      if (!watch) watch = setInterval(lookOut, 400);
    }
    pausers.push(pause);

    if (video) {
      video.removeAttribute('controls');
      var over = button('reel-over', 'play', 'Play the video', video.parentNode, toggle);
      play = button('reel-play', 'play', 'Play', bar, toggle);
      seek = make('input', 'reel-seek', bar);
      seek.type = 'range'; seek.min = 0; seek.max = 1000; seek.value = 0; seek.disabled = true;
      seek.setAttribute('aria-label', 'Place in the video');
      time = make('span', 'reel-time', bar);
      sound = button('reel-sound', 'sound', 'Mute', bar, function () { video.muted = !video.muted; });

      var tell = function () {
        var d = video.duration || 0, k = d ? video.currentTime / d : 0;
        time.textContent = clock(video.currentTime) + ' / ' + (d ? clock(d) : video.getAttribute('data-length') || '');
        seek.value = Math.round(k * 1000);
        seek.style.setProperty('--k', k * 100 + '%');
        seek.setAttribute('aria-valuetext', time.textContent);
      };
      var state = function () {
        var on = !video.paused;
        face(play, on ? 'pause' : 'play', on ? 'Pause' : 'Play');
        over.hidden = on;
        if (on) started(); else { clearInterval(watch); watch = 0; }
      };
      video.addEventListener('click', toggle);
      video.addEventListener('play', state);
      video.addEventListener('pause', state);
      video.addEventListener('timeupdate', tell);
      video.addEventListener('loadedmetadata', function () { seek.disabled = false; tell(); });
      video.addEventListener('volumechange', function () { face(sound, video.muted ? 'muted' : 'sound', video.muted ? 'Unmute' : 'Mute'); });
      seek.addEventListener('input', function () { video.currentTime = seek.value / 1000 * video.duration; tell(); });
      tell();
    }
    if (tube) {
      /* Nothing loads from YouTube but the still until someone presses play. */
      var mark = make('span', 'reel-btn reel-over', tube);
      mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON.play + '</svg>';
      tube.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        frame = document.createElement('iframe');
        frame.src = 'https://www.youtube-nocookie.com/embed/' + tube.getAttribute('data-youtube') + '?autoplay=1&rel=0&fs=0&playsinline=1&enablejsapi=1';
        frame.title = tube.getAttribute('aria-label') || 'Video';
        frame.allow = 'autoplay; encrypted-media';
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.setAttribute('data-note', tube.getAttribute('data-note') || '');
        tube.parentNode.replaceChild(frame, tube);
        started();
      });
    }

    /* ── Bigger, and back ── */
    var note = make('span', 'reel-note', bar);
    var size = button('reel-size', 'grow', 'Make it bigger', bar, function () { if (big()) box.close(); else grow(); });
    function grow() {
      reel.style.height = reel.offsetHeight + 'px';      // hold its place in the page
      box.setAttribute('role', 'dialog');
      box.showModal();
      face(size, 'shrink', 'Make it smaller');
    }
    box.addEventListener('close', function () {
      reel.style.height = '';
      box.setAttribute('role', 'group');
      face(size, 'grow', 'Make it bigger');
    });
    [].forEach.call(track.querySelectorAll('.reel-slide > img'), function (img) {
      img.addEventListener('click', function () { if (!big()) grow(); });
    });

    /* Anywhere that isn't the picture or a control closes it. Where the press
       began counts too, or dragging off the end of the slider would. */
    var from = true;
    function off(e) {      // the path, not the target: a button may have changed its icon since the press
      return !e.composedPath().some(function (el) { return el.matches && el.matches('.reel-stage, .reel-btn, .reel-seek'); });
    }
    box.addEventListener('pointerdown', function (e) { from = off(e); });
    box.addEventListener('click', function (e) { if (big() && from && off(e)) box.close(); });

    box.addEventListener('keydown', function (e) {
      if (e.target === seek || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      go(at + (e.key === 'ArrowLeft' ? -1 : 1));
    });

    /* A swipe moves the strip by itself; this only notices where it got to.
       When the box changes size, it goes back to the same slide. */
    track.addEventListener('scroll', function () {
      if (track.clientWidth !== width) return;
      var i = Math.round(track.scrollLeft / width);
      if (i !== at && Math.abs(track.scrollLeft - i * width) < 2) show(i);
    }, { passive: true });
    function settle() { width = track.clientWidth; track.scrollTo({ left: at * width, behavior: 'instant' }); }
    if (window.ResizeObserver) new ResizeObserver(settle).observe(track);
    show(0);
    settle();
  });
})();

/* ============================================================
   Projects — scrolling opens them, one after another

   Three ways to do that, because a phone is not a small desktop:

   .is-live  (wide windows) The list holds still while you scroll
             and the open project moves down it. Clicking a title
             jumps the page to that project's turn, so the scroll
             position and the open panel can never disagree.

   .is-stack (phones) Each project is a sheet the size of the
             screen, and each slides up over the last. The pinning is
             all CSS; this only makes the sheets one height, so none
             pokes out from under the next.

   .is-flow  (tablets, and windows too short for either) Nothing
             is pinned. The projects run down the page as cards,
             and each is drawn in as you reach it.

   Enhancement only, and it opts *in*. Without either class every
   project is simply open, in order.
   ============================================================ */
(function initProjects() {
  var scroll = document.querySelector('.projects-scroll');
  if (!scroll) return;

  var stage = scroll.querySelector('.projects-stage');
  var items = [].slice.call(scroll.querySelectorAll('.project'));
  if (items.length < 2) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var phone = window.phoneView || { matches: false };   // set by drawings.js
  var STICK = 72;        // clear of the sticky nav
  var SLOT = 0.45;       // screens of scroll per project
  var ROOM = 10;         // least space left under the list
  var live = false;
  var index = -1;
  var frame = null;
  var top = STICK;       // where the list actually sticks; set by sync()

  function tab(item) { return item.querySelector('.project-tab'); }
  function inner(item) { return item.querySelector('.project-panel-in'); }

  /* The height of the live list with its tallest panel open, whichever one is
     open now. Transitions are off while it looks, or it would catch rows and
     panels halfway through changing size. */
  function tallestStage() {
    var tallest = items.reduce(function (a, b) {
      return inner(b).scrollHeight > inner(a).scrollHeight ? b : a;
    });
    items.forEach(function (item) { item.classList.toggle('is-open', item === tallest); });
    var height = stage.offsetHeight;
    items.forEach(function (item, i) { item.classList.toggle('is-open', i === index); });
    return height;
  }

  /* The window, less the nav and the roll lying along the bottom (roll.js
     publishes its size as --roll). */
  function rollHeight() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--roll')) || 0;
  }
  function room() {
    return window.innerHeight - STICK - rollHeight() - ROOM;
  }

  /* Distance from the top of the document to the scroll block. A rect read
     rather than offsetTop, which is measured from the nearest positioned
     ancestor and would aim this at the wrong part of the page. */
  function blockTop() {
    return scroll.getBoundingClientRect().top + window.scrollY;
  }
  function slotTop(i) {
    return blockTop() - top + (i + 0.5) * window.innerHeight * SLOT;
  }

  function open(next, viaClick) {
    next = Math.max(0, Math.min(items.length - 1, next));
    if (next !== index) {
      index = next;
      items.forEach(function (item, i) {
        item.classList.toggle('is-open', i === index);
        tab(item).setAttribute('aria-expanded', String(i === index));
      });
    }
    if (viaClick) window.scrollTo({ top: slotTop(index), behavior: 'smooth' });
  }

  function onScroll() {
    frame = null;
    if (!live) return;
    // floor, not round: each project owns one whole slot, so the first and
    // last get the same turn as the rest.
    var into = top - scroll.getBoundingClientRect().top;
    open(Math.floor(into / (window.innerHeight * SLOT)));
  }

  /* Cards: every panel open, nothing selected. */
  function relax() {
    index = -1;
    items.forEach(function (item) {
      item.classList.remove('is-open');
      tab(item).setAttribute('aria-expanded', 'true');
    });
    scroll.style.removeProperty('--scroll-room');
  }

  /* Phones. Sheets only pin if the whole of the tallest one can be seen at
     once, or its last lines would be covered before you got to them. A wordy
     one gives up some of its drawing first, down to VIEW_MIN px. */
  var VIEW_MIN = 110;
  function stack() {
    relax();
    live = false;
    scroll.classList.remove('is-live', 'is-flow');
    scroll.classList.add('is-stack');
    scroll.style.removeProperty('--card-h');
    scroll.style.setProperty('--n', items.length);
    items.forEach(function (item, i) { item.style.setProperty('--i', i); item.style.removeProperty('--view-h'); });

    var last = parseFloat(getComputedStyle(items[items.length - 1]).top) || 0;
    var space = smallScreen() - rollHeight() - 4 - last;
    items.forEach(function (item) {
      var over = item.offsetHeight - space, view = item.querySelector('.view, .reel');
      if (over > 0 && view && view.offsetHeight - over >= VIEW_MIN) item.style.setProperty('--view-h', Math.floor(view.offsetHeight - over) + 'px');
    });
    var tallest = items.reduce(function (max, item) { return Math.max(max, item.offsetHeight); }, 0);
    if (tallest > space) {
      items.forEach(function (item) { item.style.removeProperty('--view-h'); });
      scroll.classList.remove('is-stack');
      scroll.classList.add('is-flow');
    } else scroll.style.setProperty('--card-h', tallest + 'px');
  }

  /* The window with a phone browser's bars showing, which is the least of it
     anyone will see. */
  function smallScreen() {
    var probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;top:0;visibility:hidden;height:100vh;height:100svh';
    document.body.appendChild(probe);
    var h = probe.offsetHeight;
    probe.remove();
    return Math.min(h, window.innerHeight);
  }

  function sync() {
    if (phone.matches) return stack();
    scroll.classList.remove('is-stack');
    items.forEach(function (item) { item.style.removeProperty('--view-h'); });

    /* Measured with the list styled as it would be live, then kept or undone
       before anything paints. */
    var was = live, height = 0;
    if (window.innerWidth > 900) {
      scroll.classList.remove('is-flow');
      scroll.classList.add('is-live', 'is-measuring');
      height = tallestStage();
    }
    live = height > 0 && height <= room();
    scroll.classList.toggle('is-live', live);
    scroll.classList.toggle('is-flow', !live);
    void stage.offsetHeight;          // settle it before transitions come back
    scroll.classList.remove('is-measuring');
    if (!live) return relax();

    /* Centred in the room there is, on its tallest state, so a shorter panel
       opening never moves it. */
    top = STICK + Math.max(0, Math.round((room() - height) / 2));
    scroll.style.setProperty('--stage-top', top + 'px');
    scroll.style.setProperty('--scroll-room', Math.round(height + items.length * window.innerHeight * SLOT) + 'px');
    if (!was) index = -1;             // coming back from cards: apply, don't early-return
    onScroll();
  }

  items.forEach(function (item, i) {
    tab(item).addEventListener('click', function () { if (live) open(i, true); });
  });

  /* A link to one project (#project-alarm-clock) takes its turn in the list,
     whether it is clicked here or followed from another page. */
  function openHash(hash) {
    var i = /^#project-/.test(hash) ? items.indexOf(document.getElementById(hash.slice(1))) : -1;
    if (i < 0) return false;
    if (live) { open(i, true); return true; }
    if (!scroll.classList.contains('is-stack')) return false;
    /* A pinned sheet's own position says where it is stuck, not where it
       belongs, so count down the pile instead. */
    var step = items[1].offsetHeight + parseFloat(getComputedStyle(items[0]).marginBottom);
    window.scrollTo({ top: stage.getBoundingClientRect().top + window.scrollY + i * step - parseFloat(getComputedStyle(items[i]).top), behavior: 'smooth' });
    return true;
  }
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href^="#project-"]');
    if (link && openHash(link.hash)) e.preventDefault();
  });
  window.addEventListener('load', function () { sync(); openHash(location.hash); });

  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-seen');
        seen.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -24% 0px' });
    items.forEach(function (item) { seen.observe(item); });
  } else items.forEach(function (item) { item.classList.add('is-seen'); });

  window.addEventListener('scroll', function () {
    if (!frame) frame = window.requestAnimationFrame(onScroll);
  }, { passive: true });

  /* Width only: on a phone the height changes every time the toolbar slides,
     and none of this depends on it there. */
  var resizeTimer = null, lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW && (window.innerWidth <= 900 || phone.matches)) return;
    lastW = window.innerWidth;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(sync, 160);
  }, { passive: true });

  // Lettering changes the panel heights as it lands, so measure again after.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
  sync();
})();

/* ============================================================
   The name's dimension line — a real measurement, kept true as
   the window changes.
   ============================================================ */
(function initDimension() {
  var name = document.querySelector('.name h1');
  var line = document.querySelector('.name-dim');
  if (!name || !line) return;

  function measure() {
    var w = name.getBoundingClientRect().width;
    line.style.width = w + 'px';
    line.firstElementChild.textContent = Math.round(w) + ' px';
  }
  measure();
  if (window.ResizeObserver) new ResizeObserver(measure).observe(name);
  // The lettering can land while the tab is in the background, where the
  // observer waits.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
})();

/* ============================================================
   Photos — two rows on a wheel

   The figures stay in index.html as a plain grid. This deals them
   into two rows, upright and wide mixed, on one wide, gently bent
   wheel, and draws its rim. Roll it with the arrows, a drag or swipe,
   a sideways scroll, the arrow keys, or by picking a photo at the
   side. It goes all the way round, and any number of photos fits.
   ============================================================ */
(function initWheel() {
  var gallery = document.querySelector('.gallery');
  var figures = gallery ? [].slice.call(gallery.querySelectorAll('figure')) : [];
  if (figures.length < 3 || !window.requestAnimationFrame) return;

  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EYE = 1500;                  // px, the same as `perspective` in style.css
  var BEND = 5;                    // degrees a photo has turned by the edge: 0.1 is flat, 60 a tight drum
  var rad = Math.PI / 180;
  var photos = figures.map(function (el) { return { el: el, row: 0, w: 0, s: 0 }; });
  var R = 2000, span = 0, step = 500, rimY = 300, reach = 700;   // px: radius, once round, one press of an arrow, half of what shows
  var fade = 100, at = 0, to = 0, last = 0, frame = 0, near = false;

  function button(side, label) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'wheel-btn wheel-' + side; b.setAttribute('aria-label', label);
    b.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-chev"></use></svg>';
    return b;
  }
  var wheel = document.createElement('div');
  var prev = button('prev', 'Previous photos'), next = button('next', 'More photos');
  wheel.className = 'wheel';
  wheel.setAttribute('role', 'group'); wheel.setAttribute('aria-label', 'Photos');
  gallery.parentNode.insertBefore(wheel, gallery);
  [prev, gallery, next].forEach(function (el) { wheel.appendChild(el); });
  gallery.classList.add('is-wheel');
  var rim = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  rim.setAttribute('class', 'wheel-rim'); rim.setAttribute('aria-hidden', 'true');
  rim.innerHTML = '<path class="o"/><path class="v"/>';
  gallery.insertBefore(rim, gallery.firstChild);

  /* Each photo joins whichever row is shorter so far. Then the shorter row
     opens its gaps a little, so that both close up at the same point. */
  function measure() {
    var h = figures[0].querySelector('img').offsetHeight, half = gallery.clientWidth / 2;
    var ends = [0, 0], many = [0, 0], was = span;
    photos.forEach(function (p) {
      p.w = p.el.offsetWidth;
      p.row = ends[0] <= ends[1] + 1 ? 0 : 1;
      p.nth = many[p.row]++;
      p.s = ends[p.row] + p.w / 2;
      ends[p.row] += p.w + h * 0.17;
    });
    span = Math.max(ends[0], ends[1]);
    photos.forEach(function (p) {
      p.s += p.nth * (span - ends[p.row]) / many[p.row];
      p.el.style.gridRow = p.row + 1;
    });
    R = half / Math.sin(BEND * rad);
    step = half * 1.3;
    reach = Math.max(half, window.innerWidth / 2) * 1.12;    // tablets run past the column to the paper's edge
    fade = h * 0.4;
    rimY = gallery.offsetHeight / 2 - 12;
    at = to = was ? to * span / was : photos[0].s;
    draw();
  }

  /* How far round a photo is from the front, the short way. */
  function off(p, from) { var d = (p.s - from) % span; return d > span / 2 ? d - span : d < -span / 2 ? d + span : d; }

  /* Where a point on the rim lands on screen, x px round from the front, by the same sums as the CSS. */
  function spot(x, y) {
    var s = EYE / (EYE + R * (1 - Math.cos(x / R)));
    return (R * Math.sin(x / R) * s).toFixed(1) + ' ' + (y * s).toFixed(1);
  }

  function draw() {
    photos.forEach(function (p) {
      var d = off(p, at), a = d / R, css = p.el.style;
      /* Shown while any of it is in the window. With only a few photos, it fades before it has to jump sides. */
      var seen = Math.abs(d) - p.w / 2 > reach ? 0 : Math.max(0, Math.min(1, ((span - p.w) / 2 - Math.abs(d)) / fade));
      css.visibility = seen ? 'visible' : 'hidden';
      if (seen) {
        css.transform = 'translate3d(' + (R * Math.sin(a)).toFixed(2) + 'px,0,' + (R * (Math.cos(a) - 1)).toFixed(2) + 'px) rotateY(' + (a / rad).toFixed(2) + 'deg)';
        css.opacity = seen.toFixed(3);
      }
      /* Fetch a few photos ahead of the turn, so none swings round blank. */
      if (near && !p.fetched && Math.abs(d) < reach + step) { p.fetched = true; p.el.querySelector('img').loading = 'eager'; }
    });

    /* Two hoops top and bottom, notched so that you can see them turn. */
    var hoops = '', marks = '', i, k;
    [-1, 1].forEach(function (side) {
      [0, 9].forEach(function (out) {
        for (i = -12; i <= 12; i++) hoops += (i === -12 ? 'M' : 'L') + spot(i / 12 * reach, side * (rimY + out));
      });
      for (k = Math.ceil((at - reach) / 48); k * 48 <= at + reach; k++) {
        marks += 'M' + spot(k * 48 - at, side * rimY) + 'L' + spot(k * 48 - at, side * (rimY + (k % 6 ? 5 : 9)));
      }
    });
    rim.children[0].setAttribute('d', hoops);
    rim.children[1].setAttribute('d', marks);
  }

  function run(t) {
    var dt = last ? Math.min(50, t - last) / 1000 : 0.016;
    last = t;
    at += (to - at) * (1 - Math.exp(-dt * 6));
    if (Math.abs(to - at) < 0.3) { at = to; frame = last = 0; return draw(); }
    draw();
    frame = window.requestAnimationFrame(run);
  }
  function turn(target) {
    to = target;
    if (still) { at = to; return draw(); }
    if (!frame) frame = window.requestAnimationFrame(run);
  }

  prev.addEventListener('click', function () { turn(to - step); });
  next.addEventListener('click', function () { turn(to + step); });
  wheel.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    turn(to + (e.key === 'ArrowRight' ? step : -step));
  });

  /* Dragging. Up and down is left to the page (touch-action), so a thumb
     scrolling past does not catch on it. Let go mid-swipe and it rolls on. */
  var held = null, moved = false;
  gallery.addEventListener('pointerdown', function (e) {
    if (e.button || !e.isPrimary) return;
    held = { id: e.pointerId, x: e.clientX, from: at, v: 0, px: e.clientX, t: e.timeStamp }; moved = false;
  });
  gallery.addEventListener('pointermove', function (e) {
    if (!held || e.pointerId !== held.id) return;
    var dx = e.clientX - held.x;
    if (!moved) {
      if (Math.abs(dx) < 6) return;
      moved = true; held.x = e.clientX; held.from = at; dx = 0;
      gallery.setPointerCapture(held.id); gallery.classList.add('is-held');
      window.cancelAnimationFrame(frame); frame = last = 0;
    }
    if (e.timeStamp > held.t) held.v = 0.6 * held.v + 0.4 * (e.clientX - held.px) / (e.timeStamp - held.t);
    held.px = e.clientX; held.t = e.timeStamp;
    at = to = held.from - dx;
    draw();
  });
  function release(e) {
    if (!held || e.pointerId !== held.id) return;
    var flick = e.type === 'pointerup' && e.timeStamp - held.t < 80 ? held.v * 320 : 0;
    held = null; gallery.classList.remove('is-held');
    if (moved) turn(at - Math.max(-1.6 * step, Math.min(1.6 * step, flick)));
  }
  gallery.addEventListener('pointerup', release);
  gallery.addEventListener('pointercancel', release);
  gallery.addEventListener('dragstart', function (e) { e.preventDefault(); });
  gallery.addEventListener('click', function (e) {
    var el = e.target.closest('figure'), p = photos[figures.indexOf(el)];
    if (!moved && p) turn(to + off(p, to));
  });

  gallery.addEventListener('wheel', function (e) {
    var dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
    if (!dx || (!e.shiftKey && Math.abs(dx) <= Math.abs(e.deltaY))) return;
    e.preventDefault();
    turn(to + dx * (e.deltaMode ? 16 : 1));
  }, { passive: false });

  measure();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (seen, io) {
      if (seen[seen.length - 1].isIntersecting) { near = true; io.disconnect(); draw(); }
    }, { rootMargin: '150% 0px' }).observe(wheel);
  } else near = true;
  window.addEventListener('resize', measure, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
})();

/* ============================================================
   Contact — click to reveal the address

   The bar ships as a button holding the address in two halves.
   The first click swaps it for the real mailto link, so the
   second click is the one that opens a mail client.
   ============================================================ */
(function initMailReveal() {
  var button = document.querySelector('button.contact-mail');
  if (!button) return;

  button.addEventListener('click', function () {
    var address = button.getAttribute('data-user') + '@' +
                  button.getAttribute('data-domain');

    var link = document.createElement('a');
    link.className = 'contact-mail is-revealed';
    link.href = 'mailto:' + address;
    var text = document.createElement('span');
    text.textContent = address;
    link.appendChild(text);

    button.replaceWith(link);
    // The button that had focus is gone; hand it on so a keyboard user's
    // next Enter sends the email rather than starting from the top.
    link.focus({ preventScroll: true });
  });
})();
