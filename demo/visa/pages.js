// Anonymous page views for the static destination pages (same services as the rest of yizhouyu.dev).
// Nothing loads unless the page is on yizhouyu.dev itself in a normal browser: not on localhost, a preview host,
// an automated browser, or with Do Not Track / Global Privacy Control set. Only the page view is counted: no events,
// nothing typed, no names. The visa map's own opt-out (?notrack=1, stored as visa.notrack) applies here too.
(function () {
  var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var robot = navigator.webdriver || /HeadlessChrome|Lighthouse/i.test(navigator.userAgent);
  var optout = false; try { optout = localStorage.getItem('visa.notrack') === '1'; } catch (e) { }
  if (location.hostname !== 'yizhouyu.dev' || dnt || robot || optout) return;
  var add = function (src, attrs) { var s = document.createElement('script'); s.async = true; s.src = src; for (var k in attrs || {}) s.setAttribute(k, attrs[k]); document.head.appendChild(s); };
  window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', 'G-T39LJ72QFL', { allow_google_signals: false, allow_ad_personalization_signals: false });
  add('https://www.googletagmanager.com/gtag/js?id=G-T39LJ72QFL');
  add('https://static.cloudflareinsights.com/beacon.min.js', { 'data-cf-beacon': '{"token":"8502e35b873b4becad641200564f6c41"}' });
  add('https://gc.zgo.at/count.js', { 'data-goatcounter': 'https://yizhouyu.goatcounter.com/count' });
})();
