// Airport pages: the two windows follow the chips; theme; copy link. Everything is already in the page without this script.
(function () {
  var $ = function (s) { return document.querySelector(s); }, D = $('#data') && JSON.parse($('#data').textContent), S = { k: 'A', f: 'all' }, track = function (n, v) { if (window.seatTrack) window.seatTrack(n, v); };
  $('#theme').addEventListener('click', function () { var d = document.documentElement, m = $('meta[name=theme-color]'); d.dataset.theme = d.dataset.theme === 'dark' ? 'light' : 'dark'; if (m) m.content = d.dataset.theme === 'dark' ? '#10141b' : '#ffffff'; try { localStorage.setItem('theme', d.dataset.theme); } catch (e) { } });
  var c = $('#copy'); if (c) c.addEventListener('click', function () { var u = location.origin + location.pathname + '?utm_source=share&utm_medium=link', ok = function () { var t = c.textContent; c.textContent = 'Link copied'; setTimeout(function () { c.textContent = t; }, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(ok, function () { prompt('Copy this link', u); }); track('copy_link', [c.dataset.code]); });
  if (D) {
    S.v = Object.keys(D.names)[0]; S.f = (document.querySelector('.chip[data-f][aria-pressed=true]') || { dataset: { f: 'all' } }).dataset.f;
    var show = function () {
      var t = D.n[S.k + '.' + S.v + '.' + S.f], land = S.k === 'A', what = D.names[S.v], where = S.f === 'all' ? '' : (land ? ', coming ' : ', heading ') + (land ? D.from[S.f].replace(/^F/, 'f') : D.from[S.f].replace(/^From/, 'to')), say;
      if (!t) { $('#say').textContent = 'Too few flights in the sample to say.'; t = [0, 0, 0, 0]; }
      else { var L = t[0], R = t[1], hi = Math.max(L, R), w = L > R ? 'left' : 'right'; say = (land ? 'Landing' : 'Taking off') + where + ': '; say += t[3] >= 60 ? 'most flights show it to neither side.' : Math.abs(L - R) < 12 ? 'no side is clearly better.' : 'sit on the ' + w + '. ' + what + ': better from that side on ' + hi + ' of 100 flights.'; if (t[3] >= 5 && t[3] < 60) say += ' On ' + t[3] + ', neither side sees it well.'; $('#say').textContent = say; }
      ['L', 'R'].forEach(function (s, i) { $('#w' + s).style.setProperty('--p', t[i]); $('#n' + s).textContent = t[i] + '%'; });
    };
    document.querySelectorAll('.pick .chip').forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.k ? 'k' : b.dataset.v ? 'v' : 'f'; S[k] = b.dataset[k]; b.parentNode.querySelectorAll('.chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); show(); track('pick_view', [S.k === 'A' ? 'landing' : 'takeoff', S.v, S.f]); }); });
  }
  var q = $('#find'); if (q) q.addEventListener('input', function () { var n = q.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), k = 0; document.querySelectorAll('.apl li').forEach(function (l) { var on = !n || n.split(/\s+/).every(function (w) { return l.dataset.k.indexOf(w) >= 0; }); l.hidden = !on; k += on; }); $('#none').hidden = k > 0; });
})();
