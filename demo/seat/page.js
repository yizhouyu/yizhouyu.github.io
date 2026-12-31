// Airport pages: the question that decides the answer, the big answer and the two windows follow the choice, which is kept in the address
// (?from= / ?wind= / ?month=, &k=D for taking off, &see= for the other sights; the canonical link stays the bare page). Theme; copy link.
// Every answer is already written by pages.py into the page's data; the page reads well without this script (it shows the most common case).
(function () {
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); }, D = $('#data') && JSON.parse($('#data').textContent), track = function (n, v) { if (window.seatTrack) window.seatTrack(n, v); };
  $('#theme').addEventListener('click', function () { var d = document.documentElement, m = $('meta[name=theme-color]'); d.dataset.theme = d.dataset.theme === 'dark' ? 'light' : 'dark'; if (m) m.content = d.dataset.theme === 'dark' ? '#10141b' : '#ffffff'; try { localStorage.setItem('theme', d.dataset.theme); } catch (e) { } });
  var P = { from: 'from', wind: 'wind', month: 'month' }, S = D && { k: 'A', v: D.v0, o: D.o0 };
  var link = function () { if (!D) return location.origin + location.pathname; var u = new URLSearchParams(); if (S.o !== D.o0) u.set(P[D.mode], S.o); if (S.k !== 'A') u.set('k', S.k); if (S.v !== D.v0) u.set('see', S.v); var q = u.toString(); return location.origin + location.pathname + (q ? '?' + q : ''); };
  var c = $('#copy'); if (c) c.addEventListener('click', function () { var u = link(), ok = function () { var t = c.textContent; c.textContent = 'Link copied'; setTimeout(function () { c.textContent = t; }, 1800); }; u += (u.indexOf('?') < 0 ? '?' : '&') + 'utm_source=share&utm_medium=link'; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(ok, function () { prompt('Copy this link', u); }); track('copy_link', [c.dataset.code]); });
  if (D) {
    var key = function (o) { return S.k + '.' + S.v + '.' + o; };
    var show = function (keep) {
      var x = D.c[key(S.o)];
      if (!x) { S.o = D.mode === 'from' ? D.o0 : 'any'; x = D.c[key(S.o)]; }
      $('#ql').textContent = D.q[S.k === 'A' ? 0 : 1]; $('#big').innerHTML = x.b; $('#why').textContent = x.w; $('#also').textContent = D.also[S.k];
      ['L', 'R'].forEach(function (s, i) { $('#w' + s).style.setProperty('--p', x.t[i]); $('#n' + s).textContent = x.t[i] + '%'; });
      $$('.opt').forEach(function (b) {
        var y = D.c[key(b.dataset.o)]; b.disabled = !y; b.setAttribute('aria-pressed', String(b.dataset.o === S.o));
        if (b.classList.contains('mo')) { var i = b.querySelectorAll('i'), L = y ? y.t[0] : 0, R = y ? y.t[1] : 0; i[0].style.height = Math.round(R * .9) + '%'; i[1].style.height = Math.round(L * .9) + '%'; b.querySelector('b').textContent = Math.max(L, R); }
        else b.querySelector('.ov').innerHTML = y ? y.g : 'Too few flights';
      });
      $$('.chip[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === S.k)); }); $$('.chip[data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === S.v)); });
      if (!keep) try { history.replaceState(null, '', link().slice(location.origin.length) + location.hash); } catch (e) { }
    };
    // a shared link opens on its choice; anything unknown falls back to the page as it is
    var q = new URLSearchParams(location.search), o = q.get(P[D.mode]), k = q.get('k'), v = q.get('see');
    if (k === 'D') S.k = 'D'; if (v && D.names[v]) S.v = v; if (o && D.c[key(o)]) S.o = o;
    if (o || k || v) show(true);
    // counted: landing or take-off, the sight and the choice; which month is never sent, like the dates in the sun calculator
    var pick = function (what, val) { S[what] = val; show(); track('pick_view', [S.k === 'A' ? 'landing' : 'takeoff', S.v, D.mode === 'month' && S.o !== 'any' ? 'month' : S.o]); };
    $$('.opt').forEach(function (b) { b.addEventListener('click', function () { pick('o', b.dataset.o); }); });
    $$('.chip[data-k]').forEach(function (b) { b.addEventListener('click', function () { pick('k', b.dataset.k); }); });
    $$('.chip[data-v]').forEach(function (b) { b.addEventListener('click', function () { pick('v', b.dataset.v); }); });
  }
  var f = $('#find'); if (f) f.addEventListener('input', function () { var n = f.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), k = 0; $$('.apl li').forEach(function (l) { var on = !n || n.split(/\s+/).every(function (w) { return l.dataset.k.indexOf(w) >= 0; }); l.hidden = !on; k += on; }); $('#none').hidden = k > 0; });
})();
