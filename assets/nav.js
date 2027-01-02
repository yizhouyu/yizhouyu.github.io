/* The site nav, shared by every page (markup from tools/site_nav.py, styles in /assets/nav.css):
   the theme button, the EN / 中文 switch, and which tab or home-page section you are on.
   Pages in one language keep the switch's place but hide it (data-off), so nothing moves between pages.
   The map of /vlogs/ runs its own language and map colours: on it (data-lang="app") the switch and the theme button
   only announce the choice ('site:lang', 'site:theme' on document) and the map does the rest. */
(function () {
  var root = document.documentElement, nav = document.querySelector('.snav');
  if (!nav) return;
  if (!/(^|\s)js(\s|$)/.test(root.className)) root.className += (root.className ? ' ' : '') + 'js';
  var mq = matchMedia('(prefers-color-scheme: dark)'), app = nav.getAttribute('data-lang') === 'app';
  var lg = nav.querySelector('.lg:not([data-off])');
  function lang() { return /^zh/i.test(root.lang) ? 'zh' : 'en'; }
  function theme() { return root.getAttribute('data-theme') || (mq.matches ? 'dark' : 'light'); }

  /* the theme button: an icon only, its label says the state and the switch, in the page's language */
  function themeText() {
    var t = theme(), o = t === 'dark' ? 'light' : 'dark', zh = lang() === 'zh', Z = { dark: '深色', light: '浅色' };
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-label', zh ? '现在是' + Z[t] + '，换成' + Z[o] : 'Theme: ' + t + '. Switch to ' + o);
      b.title = zh ? '换成' + Z[o] : 'Switch to ' + o + ' theme';
      b.setAttribute('data-state', t);
      var l = b.querySelector('[data-theme-label]');
      if (l) l.textContent = t === 'dark' ? 'Dark' : 'Light';
    });
  }
  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var n = theme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', n);
      try { localStorage.setItem('theme', n); } catch (e) {}
      themeText();
      document.dispatchEvent(new CustomEvent('site:theme', { detail: n }));
    });
  });
  if (mq.addEventListener) mq.addEventListener('change', function () { themeText(); document.dispatchEvent(new CustomEvent('site:theme', { detail: theme() })); });

  /* EN / 中文: one language at a time; the choice is kept (localStorage 'demo.lang', the same key on every page) */
  var T = { en: root.getAttribute('data-title-en') || document.title, zh: root.getAttribute('data-title-zh') };
  /* the nav's own labels for screen readers, in the page's language */
  var L = { en: ['YZY — Yizhou Yu, home', 'Site', 'Language'], zh: ['YZY — 俞奕舟，首页', '网站', '语言'] };
  function show() {
    var l = lang(), y = nav.querySelector('.brand .yzy'), c = nav.querySelector('.cells'), g = nav.querySelector('.lg');
    if (y) y.setAttribute('aria-label', L[l][0]);
    if (c) c.setAttribute('aria-label', L[l][1]);
    if (g) g.setAttribute('aria-label', L[l][2]);
    if (lg) lg.querySelectorAll('[data-lang-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang-set') === l)); });
    if (lg && !app && T.zh) document.title = T[l];
    themeText();
  }
  /* the other language is longer or shorter, so the page would jump: keep the part you were reading under the nav
     (the innermost section at the nav line, and how far into it you were) */
  function keep() {
    if (scrollY < 8) return function () {};
    var line = (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) + 1, at = null, f = 0;
    document.querySelectorAll('main section, main .sec, main > *').forEach(function (s) {
      var r = s.getBoundingClientRect(); if (r.height && r.top <= line && r.bottom > line) { at = s; f = (line - r.top) / r.height; }
    });
    if (!at) return function () {};
    return function () {
      var r = at.getBoundingClientRect(); if (!r.height) return;
      window.scrollTo({ top: Math.max(0, scrollY + r.top + f * r.height - line), behavior: 'instant' });
    };
  }
  function set(l) {
    try { localStorage.setItem('demo.lang', l); } catch (e) {}
    if (app) { document.dispatchEvent(new CustomEvent('site:lang', { detail: l })); return; }
    var back = keep();
    root.lang = l === 'zh' ? 'zh-Hans' : 'en';
    try { var u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', l); history.replaceState(history.state, '', u); } } catch (e) {}
    show();
    document.dispatchEvent(new CustomEvent('site:lang', { detail: l }));
    back(); requestAnimationFrame(back);   // again once the page has redrawn (the home's weeks grid is rebuilt for the language)
  }
  if (lg) lg.querySelectorAll('[data-lang-set]').forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('data-lang-set') !== lang()) set(b.getAttribute('data-lang-set')); }); });
  new MutationObserver(show).observe(root, { attributes: true, attributeFilter: ['lang', 'data-theme'] });

  /* the tab of this page is marked by the generator (aria-current="page"); on the home page the section in view
     (Now, About, Work) is marked while you scroll, and nothing when you are between them */
  function spy() {
    var links = nav.querySelectorAll('[data-sec]'), secs = [];
    links.forEach(function (a) { var s = document.getElementById(a.getAttribute('data-sec')); if (s) secs.push([s, a]); });
    if (!secs.length) return;
    var all = document.querySelectorAll('main section[id]'), raf = 0;
    function mark() {
      var line = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0, cur = null;
      all.forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top <= line + 40 && r.bottom > line + 40) cur = s; });
      secs.forEach(function (p) { if (p[0] === cur) p[1].setAttribute('aria-current', 'true'); else p[1].removeAttribute('aria-current'); });
    }
    function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; mark(); }); }
    addEventListener('scroll', later, { passive: true }); addEventListener('resize', later); addEventListener('hashchange', later);
    mark();
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', spy); else spy();
  show();
})();

/* YZY mark (the nav and the footer of every page): the string is a palindrome, so the two Ys trade places (one over the Z, one under) and land identical. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function all() { document.querySelectorAll('.yzy').forEach(one); }   // after the page is read: the footer's mark comes after this script
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', all); else all();
  function one(m) {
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
  }
})();
