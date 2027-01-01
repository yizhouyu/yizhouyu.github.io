// Anonymous page views for the static destination pages (same services as the rest of yizhouyu.dev).
// Nothing loads unless the page is on yizhouyu.dev itself in a normal browser: not on localhost, a preview host,
// an automated browser, or with Do Not Track / Global Privacy Control set. Only the page view is counted: no events,
// nothing typed, no names, no ?parameters (only utm_* codes) and no referrer path. The visa map's own opt-out (?notrack=1, stored as visa.notrack) applies here too.
(function () {
  // on every visit, before any Cloudflare beacon runs (the one Cloudflare adds at the end of the page on its way runs after this):
  // one report per visit (spa: false), the referrer as its origin only. Sends nothing itself. Same as prepare() in send.js.
  try { window.__cfBeacon = Object.assign({ spa: false }, window.__cfBeacon); } catch (e) { }
  try { var o0 = document.referrer ? new URL(document.referrer).origin + '/' : ''; Object.defineProperty(document, 'referrer', { configurable: true, get: function () { return o0; } }); } catch (e) { }
  var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var robot = navigator.webdriver || /HeadlessChrome|Lighthouse/i.test(navigator.userAgent);
  var optout = false; try { optout = localStorage.getItem('visa.notrack') === '1'; } catch (e) { }
  if (location.hostname !== 'yizhouyu.dev' || dnt || robot || optout) return;
  // send.js (shared with every demo, copied from demos/_shared by sync.py) sends the bare path, utm_* codes and the referrer's host
  var me = document.currentScript && document.currentScript.src;
  import(new URL('send.js?v=f6858765', me || location.href).href).then(function (m) { m.load(); m.count({ path: location.pathname }); }).catch(function () { });
})();
