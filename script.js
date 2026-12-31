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
     once, or its last lines would be covered before you got to them. */
  function stack() {
    relax();
    live = false;
    scroll.classList.remove('is-live', 'is-flow');
    scroll.classList.add('is-stack');
    scroll.style.removeProperty('--card-h');
    scroll.style.setProperty('--n', items.length);
    items.forEach(function (item, i) { item.style.setProperty('--i', i); });

    var tallest = items.reduce(function (max, item) { return Math.max(max, item.offsetHeight); }, 0);
    var last = parseFloat(getComputedStyle(items[items.length - 1]).top) || 0;
    if (last + tallest > smallScreen() - rollHeight() - 4) {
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
