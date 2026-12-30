// The sending part of every demo page's anonymous counts: the ONE place that talks to GoatCounter, the Google tag and the
// Cloudflare beacon. Source: demos/_shared/send.js; `python3 demos/_shared/sync.py` copies it unchanged next to each page's
// counter (never edit a copy). Rules and tests: demos/_shared/ANALYTICS.md, demos/_shared/tracktest.mjs (leakCheck runs the
// services' real scripts and catches what they send).
//
// What leaves the page, to all three services: the page's bare path, the utm_source / utm_medium / utm_campaign codes of the
// link, the referrer's host. Never the rest of the address (?parameters, the #state the page writes while you use it), never the
// referrer's path or query. The callers decide whether to send at all (yizhouyu.dev, a real browser, no DNT/GPC, no ?notrack=1)
// and call load() only then; nothing here runs on its own.
export const SITE = { host: 'yizhouyu.dev', ga: 'G-T39LJ72QFL', cf: '8502e35b873b4becad641200564f6c41', gc: 'https://yizhouyu.goatcounter.com/count' };
const code = v => String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40);

// "?utm_source=x&utm_medium=social&utm_campaign=y", only those three, each a short code; '' when the link has none
export function utm() {
  try { const q = new URLSearchParams(location.search), u = new URLSearchParams(); for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) { const v = code(q.get(k)); if (v) u.set(k, v); } const s = u.toString(); return s ? '?' + s : ''; } catch (e) { return ''; }
}
// the referrer as a host ('' when there is none or it is this site), read once before load() hides the rest of it
let ref = ''; try { ref = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) { }
export const refHost = ref === location.hostname.replace(/^www\./, '') ? '' : code(ref);

// One GoatCounter count, called at its /count address directly. (Its count.js always adds the page's whole ?query and the full
// referrer, so it is not used.) v = what goatcounter.count() took: { path, title, event }. A page view also carries the referrer
// host and the utm_* codes; an event carries neither. sendBeacon, else an image; a blocked request simply fails.
export function count(v) {
  try {
    const o = { p: v.path, t: v.title == null ? document.title : v.title, s: screen.width, b: 0 };
    if (v.event) o.e = 'true'; else { if (refHost) o.r = 'https://' + refHost + '/'; const q = utm(); if (q) o.q = q; }
    o.rnd = Math.random().toString(36).slice(2, 7);
    const url = SITE.gc + '?' + Object.keys(o).filter(k => o[k] !== '' && o[k] != null).map(k => k + '=' + encodeURIComponent(o[k])).join('&');
    if (!(navigator.sendBeacon && navigator.sendBeacon(url))) new Image().src = url;
  } catch (e) { }
}

// Before any Cloudflare beacon runs (ours, or the one Cloudflare adds at the end of every page on its way, which is deferred and so
// runs after the page's own scripts): whichever beacon runs first takes its settings from window.__cfBeacon and the other one stops.
// spa: false makes that one report the page once, not again on every address change; document.referrer is cut to its origin,
// because the beacon reads it itself and keeps its path. Harmless when nothing is counted, so callers run it on every visit.
// The ?notrack guard in <head> may already have set __cfBeacon (load: 'single' stops every beacon): kept as it is.
let prepared = false;
export function prepare() {
  if (prepared) return; prepared = true;
  try { window.__cfBeacon = Object.assign({ spa: false }, window.__cfBeacon); } catch (e) { }
  let origin = ''; try { origin = document.referrer ? new URL(document.referrer).origin + '/' : ''; } catch (e) { }
  try { Object.defineProperty(document, 'referrer', { configurable: true, get: () => origin }); } catch (e) { }
}

// The Google tag watches the address bar on its own: it wraps history.pushState / replaceState and listens to popstate, hashchange
// and back-forward-cache restores, and when the address (without #) changed it sends one more page_view carrying the whole new
// address and the whole old one (every ?parameter the page wrote, such as bed's heights). Two locks, both set before it loads:
// - the registry in which Google tags on one page note that these listeners are already set up (so that a second tag does not
//   add them again; window.google_tag_manager.autoEventsSettings, keys hl / ehl / bfcache) says they are: it adds none;
// - history.pushState / replaceState are pinned to the browser's own on this page, so it cannot wrap them even if that registry
//   changes one day (tracktest.mjs leakCheck, with the real gtag.js refreshed weekly, would then report the popstate path).
// Nothing changes for the page: history.* still works as before, back / forward and shared links are the browser's own.
export function still() {
  try { const g = window.google_tag_manager = window.google_tag_manager || {}, a = g.autoEventsSettings = g.autoEventsSettings || {};
    for (const k of ['hl', 'ehl', 'bfcache']) a[k] = Object.assign(a[k] || {}, { init: true }); } catch (e) { }
  for (const k of ['pushState', 'replaceState']) try { const f = History.prototype[k]; if (typeof f === 'function') Object.defineProperty(history, k, { configurable: true, get: () => f, set() { } }); } catch (e) { }
}

// Loads the Google tag and the Cloudflare beacon, once. page: the path to report (default: this page's).
let loaded = false;
export function load({ page = location.pathname } = {}) {
  if (loaded) return; loaded = true;
  try {
    const add = (src, attrs) => { const s = document.createElement('script'); s.async = true; s.src = src; for (const k in attrs || {}) s.setAttribute(k, attrs[k]); document.head.appendChild(s); return s; };
    prepare(); still();
    window.dataLayer = window.dataLayer || []; window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // the address without unknown ?parameters or the #state, the referrer as a host; every later event keeps these
    window.gtag('config', SITE.ga, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.origin + page + utm(), page_referrer: refHost ? 'https://' + refHost + '/' : '' });
    add('https://www.googletagmanager.com/gtag/js?id=' + SITE.ga);
    // spa: false: these pages rewrite their address while you use them, which would otherwise count as a new page each time
    add('https://static.cloudflareinsights.com/beacon.min.js', { 'data-cf-beacon': JSON.stringify({ token: SITE.cf, spa: false }) });
  } catch (e) { }
}
