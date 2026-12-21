// Anonymous usage counts for the seat pages (same rules as the visa map, see ANALYTICS.md in the source folder).
// Sent: that a page was opened, and which buttons were used, as short codes. Never sent: anything typed or chosen in the sun
// calculator (airports, dates, times), names, or the part of the address after # or ?. Nothing is sent outside yizhouyu.dev,
// from automated browsers, or with Do Not Track / Global Privacy Control set. ?notrack=1 stops counting in this browser.
(function () {
  var test = typeof window.__trackTest === 'object' && window.__trackTest;
  var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var robot = navigator.webdriver || /HeadlessChrome|Lighthouse/i.test(navigator.userAgent), out = false;
  try { var m = location.search.match(/[?&]notrack=([01])/); if (m) localStorage.setItem('visa.notrack', m[1]); out = localStorage.getItem('visa.notrack') === '1'; } catch (e) { }
  var live = !!(test && test.live) || (location.hostname === 'yizhouyu.dev' && !robot && !dnt && !out), log = [], q = [], ready = false;
  var val = function (v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40); };
  var send = function (v) { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(v); }, gc = function (v) { ready ? send(v) : q.push(v); };
  window.seatTrack = function (name, values) {
    var row = ['seat', name].concat((values || []).map(val).filter(Boolean)).join('/'); log.push(row); if (!live) return;
    gc({ event: true, path: row, title: row.replace(/\//g, ' ') }); if (window.gtag) window.gtag('event', name, { map: 'seat', value_code: val((values || []).join('.')) });
  };
  window.__seatTrack = { live: live, log: log };
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-ev]'); if (a) { var p = a.getAttribute('data-ev').split('/'); window.seatTrack(p[0], p.slice(1)); } });
  // which post brought someone: only the three utm words, cut to a short code
  var utm = ['source', 'medium', 'campaign'].map(function (k) { var m = location.search.match(new RegExp('[?&]utm_' + k + '=([\\w.-]*)')); return m ? m[1] : ''; }); if (utm[0]) window.seatTrack('campaign', utm);
  if (!live) return;
  var path = location.pathname; gc({ path: path });
  if (test) { ready = true; q.splice(0).forEach(send); return; }
  var add = function (src, attrs) { var s = document.createElement('script'); s.async = true; s.src = src; for (var k in attrs || {}) s.setAttribute(k, attrs[k]); document.head.appendChild(s); return s; };
  var clean = location.origin + path + (location.search.match(/[?&]utm_[^#]*/) ? '?' + location.search.slice(1).split('&').filter(function (x) { return /^utm_(source|medium|campaign)=[\w.-]*$/.test(x); }).join('&') : '');
  window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date()); window.gtag('config', 'G-T39LJ72QFL', { page_location: clean, allow_google_signals: false, allow_ad_personalization_signals: false });
  add('https://www.googletagmanager.com/gtag/js?id=G-T39LJ72QFL');
  add('https://static.cloudflareinsights.com/beacon.min.js', { 'data-cf-beacon': '{"token":"8502e35b873b4becad641200564f6c41"}' });
  add('https://gc.zgo.at/count.js', { 'data-goatcounter': 'https://yizhouyu.goatcounter.com/count', 'data-goatcounter-settings': '{"no_onload":true}' }).onload = function () { ready = true; q.splice(0).forEach(send); };
})();
