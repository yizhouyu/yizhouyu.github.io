// Anonymous usage counts for the demo pages of yizhouyu.dev (owner, 2026-12-29: 「那些匿名统计…as a rule，所有都可以加」).
// ONE file: demos/_shared/track.js is the source; `python3 demos/_shared/sync.py` copies it unchanged into every page that uses it
// (`--check` says when a copy is stale). Same rules as visa/site/track.js and bed/site/track.js; see demos/_shared/ANALYTICS.md.
//
// What is sent: the page was opened (language, phone or computer, how it was reached, utm_* of the link, the referrer's host),
// and which features were used, as short codes. What is never sent: anything typed, names, places, addresses, photos or any
// image data, QR contents, positions, IP-derived data of our own. Every value passes val(): letters, digits, _ . - only, 40 at most,
// so free text cannot get through by accident. The services are the ones the main site already uses: GoatCounter (no cookies),
// the Google tag and the Cloudflare beacon. Nothing new, nothing paid.
// Nothing is sent unless the page runs on yizhouyu.dev in a normal browser: not on localhost or a preview, not in automated or
// headless browsers, not with Do Not Track or Global Privacy Control, not after ?notrack=1 (kept in this browser; ?notrack=0 undoes it;
// the inline guard in each page's <head> stops Cloudflare's own injected beacon the same way). If a blocker stops the scripts,
// nothing breaks: every call here is wrapped and only ever adds to a small queue.
//
// Event names: lower-case, verb first, the same name means the same thing on every page; GoatCounter has no parameters, so each
// event is one path row  <page>/<event>/<value>/<value>  (e.g. wifi/pick_band/5ghz). Shared names:
//   visit, campaign, referrer        start(): how the visitor arrived
//   start_play/<what>                the first real interaction of this visit (once)
//   reach_end/<what>                 reached a result / an ending (once per visit; later endings use the page's own event)
//   open_page/<path>, open_source/<host>   a link to another page of this site / to an outside source (filled in automatically)
//   copy_link, save_image, share_native, switch_lang/<to>, open_about
const SITE = { host: 'yizhouyu.dev', ga: 'G-T39LJ72QFL', cf: '8502e35b873b4becad641200564f6c41', gc: 'https://yizhouyu.goatcounter.com/count' };

// one short code: letters, digits, _ . - ; anything else is dropped
export const val = (v, keepCase) => { let s = String(v == null ? '' : v); if (!keepCase) s = s.toLowerCase(); return s.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40); };

// the decision, as a pure function so a test can check every case (host, robot, DNT/GPC, opt-out)
export function decide({ host, ua = '', webdriver = false, dnt = false, gpc = false, optout = false }) {
  return host === SITE.host && !webdriver && !/HeadlessChrome|Headless|Lighthouse|PhantomJS|Playwright|puppeteer/i.test(ua) && !dnt && !gpc && !optout;
}
let optout = false; try { const m = location.search.match(/[?&]notrack=([01])/); if (m) localStorage.setItem('visa.notrack', m[1]); optout = localStorage.getItem('visa.notrack') === '1'; } catch (e) { }
export const live = decide({ host: location.hostname, ua: navigator.userAgent, webdriver: !!navigator.webdriver, dnt: navigator.doNotTrack === '1' || window.doNotTrack === '1', gpc: navigator.globalPrivacyControl === true, optout });
const state = window.__track = { live, map: '', log: [] }; // what the page decided to count (memory only, so a test can read it)

// GoatCounter is called directly at its /count address (what its count.js does), because count.js always adds the whole
// ?query of the page and the full referrer: here the path is the bare page path, the query holds only the utm_* codes, the
// referrer is a host. sendBeacon, else an image; a blocked request simply fails.
const utm = () => { const q = new URLSearchParams(location.search), u = new URLSearchParams(); for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) { const v = val(q.get(k)); if (v) u.set(k, v); } const s = u.toString(); return s ? '?' + s : ''; };
let refHost = ''; try { refHost = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) { }
if (refHost === location.hostname.replace(/^www\./, '')) refHost = '';
refHost = val(refHost);
function gc(d) {
  try {
    const o = Object.assign({ s: screen.width, b: 0, rnd: Math.random().toString(36).slice(2, 7) }, d);
    const url = SITE.gc + '?' + Object.keys(o).filter(k => o[k] !== '' && o[k] != null).map(k => k + '=' + encodeURIComponent(o[k])).join('&');
    if (!(navigator.sendBeacon && navigator.sendBeacon(url))) new Image().src = url;
  } catch (e) { }
}

function boot() {
  if (!live) return;
  try {
    const add = (src, attrs) => { const s = document.createElement('script'); s.async = true; s.src = src; for (const k in attrs || {}) s.setAttribute(k, attrs[k]); document.head.appendChild(s); return s; };
    window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // the page address without its state (#…) or unknown ?parameters, the referrer as a host
    window.gtag('config', SITE.ga, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.origin + location.pathname + utm(), page_referrer: refHost ? 'https://' + refHost + '/' : '' });
    add('https://www.googletagmanager.com/gtag/js?id=' + SITE.ga);
    // spa: false: these pages rewrite their address while you play (the state after #), which would otherwise count as a new page each time
    add('https://static.cloudflareinsights.com/beacon.min.js', { 'data-cf-beacon': JSON.stringify({ token: SITE.cf, spa: false }) });
  } catch (e) { }
}

// params: every value passes val(); path: the values that also go into the GoatCounter row (in order)
export function track(name, params = {}, path = []) {
  try {
    const map = state.map || 'demo', p = { map };
    for (const k in params) { const v = val(params[k]); if (v !== '') p[k] = v; }
    const row = [map, val(name)].concat(path.map(x => val(x)).filter(Boolean)).join('/');
    state.log.push({ name: val(name), params: p, gc: row });
    if (state.log.length > 300) state.log.shift();
    if (!live) return;
    gc({ p: row, t: row.replace(/\//g, ' '), e: 'true' });
    if (typeof window.gtag === 'function') window.gtag('event', val(name), p);
  } catch (e) { }
}
const done = new Set();
// at most once per visit for this name (and key)
export function once(name, params = {}, path = [], key = '') { const k = name + '|' + key; if (done.has(k)) return false; done.add(k); track(name, params, path); return true; }
export const first = what => once('start_play', { what }, [what]);
export const reached = what => once('reach_end', { what }, [what]);

const KEEP = /^(utm_[a-z]+|lang|notrack|theme|fbclid|gclid|ref|s)$/; // a link with anything else in it opens a shared state
// The visit, once: page code, language shown first, device, how it was reached (entry: plain | state | a page's own code).
export function start(map, { lang = '', entry } = {}) {
  try {
    if (state.map) return; state.map = val(map);
    boot();
    const q = new URLSearchParams(location.search), g = k => val(q.get(k) || '');
    if (!entry) entry = [...q.keys()].some(k => !KEEP.test(k)) || location.hash.length > 1 ? 'state' : 'plain';
    const ref = refHost;
    const coarse = matchMedia('(pointer: coarse)').matches, device = !coarse ? 'desktop' : Math.min(innerWidth, innerHeight) <= 820 ? 'mobile' : 'tablet';
    const source = g('utm_source'), medium = g('utm_medium'), campaign = g('utm_campaign');
    if (live) gc({ p: location.pathname, t: 'demo ' + state.map, r: refHost ? 'https://' + refHost + '/' : '', q: utm() }); // the page view: bare path, utm_* codes, referrer host
    track('visit', { lang, device, entry, source, medium, campaign, ref, has_utm: source || medium || campaign ? 'yes' : 'no' }, [lang, device, entry]);
    if (source || medium || campaign) track('campaign', { source, medium, campaign }, [source || 'none', medium || 'none', campaign || 'none']);
    if (ref) track('referrer', { ref }, [ref]);
    // links: to another page of this site (its path as a code) or to an outside source (its host only)
    document.addEventListener('click', e => {
      try {
        const a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a) return;
        const u = new URL(a.getAttribute('href'), location.href);
        if (!/^https?:$/.test(u.protocol)) return;
        if (u.host === location.host || u.hostname === SITE.host) {
          if (u.pathname === location.pathname) return;
          const to = u.pathname.replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '').replace(/\//g, '-') || 'home';
          track('open_page', { to }, [to]);
        } else { const host = u.hostname.replace(/^www\./, ''); track('open_source', { host }, [host]); }
      } catch (x) { }
    }, true);
  } catch (e) { }
}
