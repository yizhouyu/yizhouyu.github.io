// Anonymous usage counts for the seat pages (same rules as the visa map, see ANALYTICS.md in the source folder).
// Sent: that a page was opened, and which buttons were used, as short codes. Never sent: anything typed or chosen in the sun
// calculator (airports, dates, times), names, the part of the address after # or ? (only utm_* codes), or the referrer's path. Nothing is sent outside yizhouyu.dev,
// from automated browsers, or with Do Not Track / Global Privacy Control set. ?notrack=1 stops counting in this browser.
(function () {
  // on every visit, before any Cloudflare beacon runs (the one Cloudflare adds at the end of the page on its way runs after this):
  // one report per visit (spa: false), the referrer as its origin only. Sends nothing itself. Same as prepare() in send.js.
  try { window.__cfBeacon = Object.assign({ spa: false }, window.__cfBeacon); } catch (e) { }
  try { var o0 = document.referrer ? new URL(document.referrer).origin + '/' : ''; Object.defineProperty(document, 'referrer', { configurable: true, get: function () { return o0; } }); } catch (e) { }
  var test = typeof window.__trackTest === 'object' && window.__trackTest;
  var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var robot = navigator.webdriver || /HeadlessChrome|Lighthouse/i.test(navigator.userAgent), out = false;
  try { var m = location.search.match(/[?&]notrack=([01])/); if (m) localStorage.setItem('visa.notrack', m[1]); out = localStorage.getItem('visa.notrack') === '1'; } catch (e) { }
  var live = !!(test && test.live) || (location.hostname === 'yizhouyu.dev' && !robot && !dnt && !out), log = [], q = [], ready = false;
  var val = function (v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40); };
  // the automated test (window.__trackTest) stubs goatcounter.count and gtag; everywhere else send.js (shared with every demo, copied
  // from demos/_shared by sync.py) sends: the bare path, utm_* codes and the referrer's host only. It is a module, loaded below.
  var S = null, send = function (v) { if (test) { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(v); } else if (S) S.count(v); }, gc = function (v) { ready ? send(v) : q.push(v); }, gq = [], ga = function (n, p) { if (test || S) { if (window.gtag) window.gtag('event', n, p); } else gq.push([n, p]); };
  window.seatTrack = function (name, values) {
    var row = ['seat', name].concat((values || []).map(val).filter(Boolean)).join('/'); log.push(row); if (!live) return;
    gc({ event: true, path: row, title: row.replace(/\//g, ' ') }); ga(name, { map: 'seat', value_code: val((values || []).join('.')) });
  };
  window.__seatTrack = { live: live, log: log };
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-ev]'); if (a) { var p = a.getAttribute('data-ev').split('/'); window.seatTrack(p[0], p.slice(1)); } });
  // which post brought someone: only the three utm words, cut to a short code
  var utm = ['source', 'medium', 'campaign'].map(function (k) { var m = location.search.match(new RegExp('[?&]utm_' + k + '=([\\w.-]*)')); return m ? m[1] : ''; }); if (utm[0]) window.seatTrack('campaign', utm);
  if (!live) return;
  var path = location.pathname; gc({ path: path });
  if (test) { ready = true; q.splice(0).forEach(send); return; }
  var me = document.currentScript && document.currentScript.src;
  import(new URL('send.js?v=251726a0', me || location.href).href).then(function (m) { S = m; m.load({ page: path }); ready = true; q.splice(0).forEach(send); gq.splice(0).forEach(function (x) { window.gtag('event', x[0], x[1]); }); }).catch(function () { });
})();
