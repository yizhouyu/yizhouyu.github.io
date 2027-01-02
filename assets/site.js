/* Site-wide behaviour: contact reveal, GoatCounter view counts, YZY mark, proof counters, ruler, post extras, Giscus. */

/* Feedback (home footer): the shared dialog in /assets/feedback.js, loaded on the first click. Sends the page, never the address. */
(function () {
  var b = document.querySelectorAll('[data-feedback]');
  if (!b.length) return;
  var me = document.currentScript && document.currentScript.src, ver = me ? (me.match(/[?&]v=([0-9a-f]+)/) || [])[1] || '' : '';
  b.forEach(function (btn) {
    btn.addEventListener('click', function () {
      import('/assets/feedback.js?v=a9e55f86').then(function (m) {
        m.openFeedback({ page: 'home', lang: /^zh/i.test(document.documentElement.lang) ? 'zh' : 'en', ver: ver, view: null, where: 'Home page' });
      });
    });
  });
})();

/* The theme button and the language switch live in /assets/nav.js with the nav itself. A page still in a browser's cache
   from before the shared nav (no .snav, for the ~10 minutes its HTML is cached) gets its theme button here, as before. */
(function () {
  if (document.querySelector('.snav')) return;
  var root = document.documentElement, mq = window.matchMedia('(prefers-color-scheme: dark)');
  function current() { return root.getAttribute('data-theme') || (mq.matches ? 'dark' : 'light'); }
  function sync() {
    var t = current();
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-label', 'Theme: ' + t + '. Switch to ' + (t === 'dark' ? 'light' : 'dark'));
      b.title = 'Switch to ' + (t === 'dark' ? 'light' : 'dark') + ' theme';
      b.setAttribute('data-state', t);
    });
  }
  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var n = current() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', n);
      try { localStorage.setItem('theme', n); } catch (e) {}
      sync(); document.dispatchEvent(new CustomEvent('site:theme', { detail: n }));
    });
  });
  if (mq.addEventListener) mq.addEventListener('change', sync);
  sync();
})();

(function () {
  /* Arriving from another page at /#now, /#work …: the browser scrolls (smoothly) to the section while fonts, pictures and the
     weeks grid are still arriving, so the page grows above it and the scroll stops short (up to ~150 px on a phone, the
     section's title under the nav). Once the scroll has ended and the page has loaded, put the section back under the nav,
     unless the visitor has scrolled by hand meanwhile. #contact has its own handling below. */
  var id = location.hash.slice(1), el = null;
  try { el = id && id !== 'contact' ? document.getElementById(decodeURIComponent(id)) : null; } catch (e) {}
  if (!el) return;
  var hand = false, done = false, t = 0;
  function byHand() { hand = true; }
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (k) { addEventListener(k, byHand, { passive: true, once: true }); });
  function again() { if (hand || done) return; el.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  function soon() { clearTimeout(t); t = setTimeout(again, 120); }
  addEventListener('scrollend', soon);
  addEventListener('load', function () { soon(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon); setTimeout(function () { again(); done = true; }, 3000); });
})();

(function () {
  /* Contact form reveal. A link to #contact (the hero's Contact button, /#contact from another page) opens the form and
     brings it into view, instead of landing on About with the form still folded away. */
  document.querySelectorAll('[data-contact-toggle]').forEach(function (b) {
    var panel = document.getElementById(b.getAttribute('aria-controls'));
    if (!panel) return;
    function show(open, focus) {
      b.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
      if (open && focus) { var f = panel.querySelector('input:not([type=hidden])'); if (f) f.focus({ preventScroll: true }); }
    }
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') !== 'true';
      show(open, true);
      // the form opens below the cards: on a phone that is off screen, so bring it up (only as far as needed)
      if (open) { var r = panel.getBoundingClientRect(); if (r.top > innerHeight - 160 || r.bottom > innerHeight) panel.scrollIntoView({ block: r.height > innerHeight * .8 ? 'start' : 'nearest' }); }
    });
    function fromHash() {
      if (location.hash !== '#' + panel.id) return;
      show(true, true);
      panel.scrollIntoView({ block: 'center' });
    }
    window.addEventListener('hashchange', fromHash);
    document.querySelectorAll('a[href="#' + panel.id + '"]').forEach(function (a) { a.addEventListener('click', function () { setTimeout(fromHash); }); }); // the same link again
    fromHash();
  });

  /* Quiet per-post view counts (GoatCounter public counter) */
  document.querySelectorAll('[data-gc-path]').forEach(function (el) {
    fetch('https://yizhouyu.goatcounter.com/counter/' + encodeURIComponent(el.getAttribute('data-gc-path')) + '.json')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { if (d && d.count) { el.innerHTML = '<span lang="en">' + d.count + ' views</span><span lang="zh-Hans">' + d.count + ' 次阅读</span>'; el.hidden = false; } })   // both: the page may switch language
      .catch(function () {});
  });
})();

/* Attributes in two languages (pages with the EN / 中文 switch): an element names them in data-zh-attr ("alt aria-label") and
   carries the Chinese in data-zh-<name>; the English stays in the attribute and is kept in data-en-<name>. */
(function () {
  var els = document.querySelectorAll('[data-zh-attr]'), root = document.documentElement;
  if (!els.length) return;
  function apply() {
    var zh = /^zh/i.test(root.lang);
    els.forEach(function (e) {
      e.getAttribute('data-zh-attr').split(/\s+/).forEach(function (a) {
        if (!e.hasAttribute('data-en-' + a)) e.setAttribute('data-en-' + a, e.getAttribute(a) || '');
        e.setAttribute(a, zh ? e.getAttribute('data-zh-' + a) : e.getAttribute('data-en-' + a));
      });
    });
  }
  apply();
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['lang'] });
})();

/* Years at Meta, counted from the July 2020 start date so the copy never goes stale. */
(function () {
  var els = document.querySelectorAll('[data-meta-years]');
  if (!els.length) return;
  var y = Math.floor((new Date() - new Date(2020, 6, 1)) / (365.25 * 864e5));
  var W = ['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen'];
  var Z = ['零','一','两','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五'];   // data-meta-years="zh": 在 Meta 六年
  els.forEach(function (e) { var k = e.getAttribute('data-meta-years'); e.textContent = k === 'word' ? (W[y] || y) : k === 'zh' ? (Z[y] || y) : y; });
})();

/* Live proof figures: total essay reads = sum of GoatCounter counts (static fallback stays if offline). */
(function () {
  var el = document.querySelectorAll('[data-reads]');
  if (el.length) {
  var paths = ['/blog/posts/claude-code-edits-my-vlogs/', '/blog/posts/deleted-the-ui/', '/blog/posts/cultivation-ai/', '/blog/posts/vibe-coding-with-claude-code/'];
  Promise.all(paths.map(function (p) {
    return fetch('https://yizhouyu.goatcounter.com/counter/' + encodeURIComponent(p) + '.json')
      .then(function (r) { return r.ok ? r.json() : { count: '0' }; })
      .then(function (d) { return parseInt(String(d.count || '0').replace(/\D/g, ''), 10) || 0; })
      .catch(function () { return 0; });
  })).then(function (n) {
    var sum = n.reduce(function (a, b) { return a + b; }, 0);
    if (sum > 0) el.forEach(function (e) { e.textContent = sum.toLocaleString('en-US'); });
  });
  }
  /* weeks so far: the exact count from the /weeks app (the number only, the DOB stays server-side), the same number /weeks/
     shows. Until it arrives the number is held invisible (class wk-wait, its width kept), so a visitor never sees a guess
     change into the real number; offline or if the endpoint fails, a month-level estimate (June 1998) is shown instead. */
  var weeksSet = false;
  function setWeeks(w) {
    if (weeksSet) return; weeksSet = true;
    document.querySelectorAll('[data-weeks-live]').forEach(function (e) { e.textContent = w.toLocaleString('en-US'); e.classList.remove('wk-wait'); });
  }
  function estimate() { setWeeks(Math.floor((new Date() - new Date(1998, 5, 1)) / 6048e5)); }
  if (document.querySelector('[data-weeks-live]')) {
    setTimeout(estimate, 4000);
    fetch('/weeks/api/weeks', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.weeks > 0) setWeeks(d.weeks); else estimate(); })
      .catch(estimate);
  }
})();

/* Life-in-Weeks ruler.
   Month-level precision only (exact DOB stays server-side in the /weeks app).
   One row per calendar year, 52 columns = weeks of that year. Lived weeks only — no future tail.
   Milestones come from /weeks/api/milestones (events flagged `home` in life-events.ts);
   M below is only the offline fallback, drawn first and replaced when the endpoint answers. */
(function () {
  var root = document.querySelector('[data-ruler]');
  if (!root) return;
  var WEEKS_URL = root.getAttribute('data-href') || 'https://yizhouyu.dev/weeks/';
  var START = new Date(1998, 5, 1);              // June 1998
  var US = new Date(2016, 7, 1), NYC = new Date(2020, 6, 1);
  var FALLBACK = [
    ['1998-06', 'Born in Shanghai'],
    ['2009-09', 'Shanghai Foreign Language School'],
    ['2016-08', 'Came to the US for college · Cornell'],
    ['2018-05', 'Meta intern'],
    ['2019-06', 'Point72 intern'],
    ['2020-05', 'Cornell M.Eng.'],
    ['2020-07', 'Meta, full-time'],
    ['2022-01', 'Started a YouTube channel'],
    ['2022-08', 'Experimentation Platform'],
    ['2022-09', 'Started dating my future wife'],
    ['2024-08', 'Adopted Humi'],
    ['2025-01', 'AI for Analytics'],
    ['2025-06', 'AI for Experimentation'],
    ['2025-07', 'Married'],
    ['2026-02', 'Agent Captain'],
    ['2026-09', 'AIGC · New AI Bets']
  ];
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  /* pages in two languages (the home page): the labels in Chinese. The list of /weeks/ is in English; a label not here stays
     in English until it is added. */
  var ZH = {
    'Born in Shanghai': '生在上海', 'Shanghai Foreign Language School': '上外附中', 'Came to the US for college · Cornell': '来美国读大学 · 康奈尔',
    'Meta intern': 'Meta 实习', 'Point72 intern': 'Point72 实习', 'Cornell M.Eng.': '康奈尔硕士（M.Eng.）', 'Meta, full-time': '入职 Meta',
    'Started a YouTube channel': '开了 YouTube 频道', 'Experimentation Platform': 'Experimentation Platform', 'Started dating my future wife': '和后来的太太开始约会',
    'Adopted Humi': '领养了 Humi', 'AI for Analytics': 'AI for Analytics', 'AI for Experimentation': 'AI for Experimentation', 'Married': '结婚',
    'Agent Captain': 'Agent Captain', 'AIGC · New AI Bets': 'AIGC · New AI Bets'
  };
  function zh() { return /^zh/i.test(document.documentElement.lang); }
  function mon(m) { return zh() ? (m + 1) + '月' : MON[m]; }
  function when(d) { return zh() ? d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月' : MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function say(l) { return zh() && ZH[l] ? ZH[l] : l; }
  var DAY = 864e5;
  function wk(d) { return Math.min(51, Math.floor((d - new Date(d.getFullYear(), 0, 1)) / (7 * DAY))); }
  var now = new Date();
  var grid = root.querySelector('.ruler-grid');
  var cap = root.querySelector('.ruler-cap');
  var defaultCap = cap ? cap.innerHTML : '';
  var nowKey = now.getFullYear() + ':' + wk(now);

  var last = null;
  function build(M) {
  last = M;
  var byCell = {};
  M.forEach(function (m) {
    var p = m[0].split('-'), d = new Date(+p[0], +p[1] - 1, 1);
    var k = d.getFullYear() + ':' + wk(d);
    (byCell[k] = byCell[k] || []).push({ when: when(d), mon: mon(d.getMonth()), label: say(m[1]) });
  });
  var lived = 0, frag = document.createDocumentFragment();
  for (var y = START.getFullYear(); y <= now.getFullYear(); y++) {
    var row = document.createElement('div');
    row.className = 'ruler-row' + (y % 5 === 0 ? ' is-5' : '');
    var lab = document.createElement('span');
    lab.className = 'ruler-yr';
    lab.textContent = y;
    row.appendChild(lab);
    var notes = [];
    for (var w = 0; w < 52; w++) {
      var s = new Date(y, 0, 1 + w * 7);
      var e = w === 51 ? new Date(y + 1, 0, 1) : new Date(y, 0, 8 + w * 7);
      var key = y + ':' + w, ms = byCell[key];
      var isLived = e > START && s <= now;
      var el;
      if (ms && isLived) {
        el = document.createElement('button');
        el.type = 'button';
        el.className = 'c m';
        var txt = ms.map(function (x) { return x.when + ' — ' + x.label; }).join('; ');
        el.setAttribute('aria-label', txt);
        el.setAttribute('data-label', txt);
        ms.forEach(function (x) { notes.push('<span class="it"><b>' + x.mon + '</b> ' + x.label + '</span>'); });
      } else {
        el = document.createElement('i');
        el.className = 'c';
        el.setAttribute('aria-hidden', 'true');
      }
      if (!isLived) el.className += ' x';
      else {
        lived++;
        el.className += s < US ? ' sh' : (s < NYC ? ' it' : ' ny');
        if (key === nowKey) el.className += ' now';
      }
      row.appendChild(el);
    }
    if (y === now.getFullYear()) notes.push('<span class="it"><b>' + mon(now.getMonth()) + '</b> <span class="now-t">' + (zh() ? '这一周' : 'This week') + '</span></span>');
    var n = document.createElement('span');
    n.className = 'ruler-note';
    n.innerHTML = notes.join('<span class="sep"> · </span>');
    row.appendChild(n);
    frag.appendChild(row);
  }
  grid.textContent = '';
  grid.appendChild(frag);
  }
  build(FALLBACK);
  fetch('/weeks/api/milestones')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (d && d.milestones && d.milestones.length) build(d.milestones.map(function (m) { return [m.month, m.label]; }));
    })
    .catch(function () {});
  var weeksSoFar = Math.floor((now - START) / (7 * DAY));   // computed live from today's date
  root.querySelectorAll('[data-weeks-count]').forEach(function (el) { el.textContent = weeksSoFar.toLocaleString('en-US'); });
  if (cap) defaultCap = cap.innerHTML;

  function show(btn) { if (cap) cap.innerHTML = '<span class="ruler-hit">' + btn.getAttribute('data-label') + '</span>'; }
  function reset() { if (cap) cap.innerHTML = defaultCap; }
  // the page changed language (the nav's EN / 中文): the labels follow
  new MutationObserver(function () { if (last) build(last); reset(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  grid.addEventListener('pointerover', function (ev) { var b = ev.target.closest('.m'); if (b) show(b); });
  grid.addEventListener('pointerleave', reset);
  grid.addEventListener('focusin', function (ev) { var b = ev.target.closest('.m'); if (b) show(b); });
  grid.addEventListener('focusout', reset);
  grid.addEventListener('click', function (ev) {
    var b = ev.target.closest('.m');
    if (b) { show(b); return; }                     // tap a milestone: read its label
    if (ev.target.closest('.c:not(.x)')) location.href = WEEKS_URL;   // any other week: open /weeks
  });
})();

/* YZY mark: its swap lives in /assets/nav.js now; this copy runs only on an old cached page without the new nav. */
(function () {
  if (document.querySelector('.snav')) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.yzy').forEach(function (m) {
    var a = m.querySelector('.y1'), b = m.querySelector('.y2');
    if (!a || !b) return;
    function measure() { m.style.setProperty('--d', (b.offsetLeft - a.offsetLeft) + 'px'); }
    function play() {
      if (reduce || m.classList.contains('swap')) return;
      measure();
      m.classList.add('swap');
      b.addEventListener('animationend', function done() { m.classList.remove('swap'); b.removeEventListener('animationend', done); });
    }
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); setTimeout(play, 500); });
    else setTimeout(play, 800);
    m.addEventListener('mouseenter', play);
    m.addEventListener('focus', play);
  });
})();


/* ===== Blog post extras (only act on pages that have .post-content) ===== */
(function () {
  var pc = document.querySelector('.post-content');
  if (!pc) return;

  /* Pull-quote style for paragraphs that are a single <strong> */
  pc.querySelectorAll('p').forEach(function (p) {
    var s = p.querySelector(':scope > strong');
    if (s && p.children.length === 1 && p.textContent.trim() === s.textContent.trim() && !/[:：]$/.test(s.textContent.trim())) p.classList.add('aphorism');
  });

  /* Reading time: 200 words per minute over the article text */
  var rt = document.querySelector('[data-reading]');
  if (rt) {
    var words = (pc.textContent || '').trim().split(/\s+/).length;
    rt.textContent = Math.max(1, Math.ceil(words / 200)) + ' min';
  }

  /* "Read by": the last fact, left out (class gc-wait) until the live view count arrives, then label and number come in
     together at the end of the row, so nothing before it moves. If the count never comes (offline, blocked), there is no
     cell at all. Old cached pages still carry a blank .gc-fallback line that held the cell's height. */
  var facts = document.querySelector('.facts');
  if (facts) new MutationObserver(function (_, obs) {
    var b = facts.querySelector('[data-gc-path]');
    if (b && !b.hidden) {
      var f = facts.querySelector('.gc-fallback'); if (f) f.remove();
      if (b.parentNode.classList) b.parentNode.classList.remove('gc-wait');
      obs.disconnect();
    }
  }).observe(facts, { attributes: true, subtree: true });

  /* Giscus comments (repo yizhouyu/blog-comments, mapped by pathname) */
  function pageTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t !== 'dark' && t !== 'light') t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return t;
  }
  function syncGiscus() {
    var f = document.querySelector('iframe.giscus-frame');
    if (f && f.contentWindow) f.contentWindow.postMessage({ giscus: { setConfig: { theme: pageTheme() } } }, 'https://giscus.app');
  }
  document.addEventListener('site:theme', syncGiscus);
  var box = document.querySelector('[data-giscus]');
  if (box) {
    var g = document.createElement('script');
    g.src = 'https://giscus.app/client.js';
    [['repo', 'yizhouyu/blog-comments'], ['repo-id', 'R_kgDOQGKylA'], ['category', 'Announcements'],
     ['category-id', 'DIC_kwDOQGKylM4Cw4bj'], ['mapping', 'pathname'], ['strict', '0'],
     ['reactions-enabled', '1'], ['emit-metadata', '0'], ['input-position', 'bottom'],
     ['theme', pageTheme()], ['lang', 'en']].forEach(function (kv) { g.setAttribute('data-' + kv[0], kv[1]); });
    g.setAttribute('crossorigin', 'anonymous');
    g.async = true;
    box.appendChild(g);
  }
})();
