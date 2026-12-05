// Anonymous usage counts for /vlogs/: the same design and checks as /trip/track.js (scratch-map docs/analytics.md).
// What is sent: the page was opened (language, phone or computer, how it was reached) and what was used: which place was
// opened, which video was sent to YouTube. What is never sent: anything about the person, free text. Every value is a short
// code made of letters, digits and _ . - (see val()). Services: GoatCounter (no cookies), the Google tag, the Cloudflare beacon.
// Nothing is sent unless the page runs on yizhouyu.dev in a normal browser: not on localhost or a preview, not in an automated
// browser (navigator.webdriver), not when the visitor sets Do Not Track or Global Privacy Control, not in a browser opted out
// with ?notrack=1 (the same switch as /trip/).
//
// Event names: lower-case words joined by _, verb first. GoatCounter has no parameters, so each event is one path row:
//   vlogs/<event>/<value>/<value>      e.g.  vlogs/watch_youtube/FykPeJM-hCA/card
export const MAP = 'vlogs';
const CFG = { host: 'yizhouyu.dev', goatcounter: 'https://yizhouyu.goatcounter.com/count', ga: 'G-T39LJ72QFL', cloudflare: '8502e35b873b4becad641200564f6c41' };

const test = typeof window.__trackTest === 'object' && window.__trackTest; // set only by the automated test, which stubs gtag and goatcounter
const dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
let optout = false; try { const m = location.search.match(/[?&]notrack=([01])/); if (m) localStorage.setItem('trip.notrack', m[1]); optout = localStorage.getItem('trip.notrack') === '1'; } catch (e) { }
const robot = navigator.webdriver || /HeadlessChrome|Lighthouse/i.test(navigator.userAgent);
export const live = !!(test && test.live) || (location.hostname === CFG.host && !robot && !dnt && !optout);
const state = window.__track = { live, log: [] }; // what the page decided to count (kept in memory only, so a test can read it)

// one short code: letters, digits, _ . - ; anything else is dropped, so free text cannot get through by accident.
// Video ids keep their case (they are case-sensitive).
const val = (v, keepCase) => { let s = String(v == null ? '' : v); if (!keepCase) s = s.toLowerCase(); return s.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40); };

let gcReady = false; const gcQueue = [];
const gcSend = v => { if (window.goatcounter && typeof window.goatcounter.count === 'function') window.goatcounter.count(v); };
function gc(v) { if (gcReady) gcSend(v); else gcQueue.push(v); }

function boot() {
  if (!live) return;
  if (test) gcReady = true;
  const add = (src, attrs) => { const s = document.createElement('script'); s.async = true; s.src = src; for (const k in attrs || {}) s.setAttribute(k, attrs[k]); if (!test) document.head.appendChild(s); return s; };
  window.dataLayer = window.dataLayer || []; if (!test) window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', CFG.ga, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.href.split('#')[0], page_title: MAP });
  add('https://www.googletagmanager.com/gtag/js?id=' + CFG.ga);
  add('https://static.cloudflareinsights.com/beacon.min.js', { 'data-cf-beacon': JSON.stringify({ token: CFG.cloudflare }) });
  // no_onload: the page view is sent by visit() with a clean path, so the ?v=..&lang=.. states do not each become a page
  add('https://gc.zgo.at/count.js', { 'data-goatcounter': CFG.goatcounter, 'data-goatcounter-settings': '{"no_onload":true}' }).onload = () => { gcReady = true; gcQueue.splice(0).forEach(gcSend); };
}

// params: every value passes through val(); path: the values that also go into the GoatCounter row (in order)
export function track(name, params = {}, path = []) {
  const p = { map: MAP };
  for (const k in params) { const v = val(params[k], k === 'video'); if (v !== '') p[k] = v; }
  const row = [MAP, name].concat(path.map((x, i) => val(x, /^[A-Za-z0-9_-]{11}$/.test(String(x))))).filter(Boolean).join('/');
  state.log.push({ name, params: p, gc: row });
  if (state.log.length > 300) state.log.shift();
  if (!live) return;
  gc({ event: true, path: row, title: row.replace(/\//g, ' ') });
  if (typeof window.gtag === 'function') window.gtag('event', name, p);
}

const INITIAL = location.search;
export function visit({ lang }) {
  const q = new URLSearchParams(INITIAL), g = k => val(q.get(k) || '');
  let ref = ''; try { ref = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) { }
  if (ref === location.hostname.replace(/^www\./, '')) ref = '';
  const coarse = matchMedia('(pointer: coarse)').matches, device = !coarse ? 'desktop' : Math.min(innerWidth, innerHeight) <= 820 ? 'mobile' : 'tablet';
  const source = g('utm_source'), medium = g('utm_medium'), campaign = g('utm_campaign');
  if (live) gc({ path: location.pathname, title: MAP });
  track('visit', { lang, device, source, medium, campaign, ref: val(ref) }, [lang, device]);
  if (ref) track('referrer', { ref: val(ref) }, [ref]);
}
boot();
