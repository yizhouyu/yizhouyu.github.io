// Anonymous usage counts, switched on by site.js (the template counts nothing). The same design, event names and checks as the
// visa map at /demo/visa/ ("map" says which page): see docs/analytics.md.
// What is sent: the page was opened (language, phone or computer, how it was reached) and which features were used.
// What is never sent: anything typed, anything about the person, free text. Every value is a short code made of
// letters, digits and _ . - (see val()). The services are the ones the site configures: GoatCounter (no cookies), the Google tag, the
// Cloudflare beacon. Nothing is sent unless the page runs on the configured address in a normal browser: not on localhost or a
// preview, not in an automated browser (navigator.webdriver), not when the visitor sets Do Not Track or Global Privacy Control,
// not in a browser that was opted out with ?notrack=1.
//
// Event names: lower-case words joined by _, verb first. GoatCounter has no parameters, so each event is one path row:
//   <map>/<event>/<value>/<value>      e.g.  trip/open_place/US-CA
import { SITE } from './site.js?v=4be28e4c';
export const MAP = 'trip';
const CFG = SITE.analytics;

const test = typeof window.__trackTest === 'object' && window.__trackTest; // set only by the automated test, which stubs gtag and goatcounter
const dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
// the owner's own browser: open the page once with ?notrack=1 to stop counting there, ?notrack=0 to count again
let optout = false; try { const m = location.search.match(/[?&]notrack=([01])/); if (m) localStorage.setItem('trip.notrack', m[1]); optout = localStorage.getItem('trip.notrack') === '1'; } catch (e) { }
// A short link's page (<site>/m/<id>, see mine.js) is counted as one page, <site>/m/: never which map was opened
const LINKED = !!document.querySelector('meta[name="trip-map"]');
const PATH = LINKED ? location.pathname.replace(/[^/]*$/, '') : location.pathname;
const robot = navigator.webdriver || /HeadlessChrome|Lighthouse/i.test(navigator.userAgent);
export const configured = !!CFG;
export const live = !!(test && test.live && CFG) || !!(CFG && location.hostname === CFG.host && !robot && !dnt && !optout);
const state = window.__track = { live, log: [] }; // what the page decided to count (kept in memory only, so a test can read it)

// one short code: letters, digits, _ . - ; anything else is dropped, so free text cannot get through by accident
const val = (v, keepCase) => { let s = String(v == null ? '' : v); if (!keepCase) s = s.toLowerCase(); return s.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40); };

let gcReady = false; const gcQueue = [];
const gcSend = v => { if (window.goatcounter && typeof window.goatcounter.count === 'function') window.goatcounter.count(v); };
function gc(v) { if (!CFG || !CFG.goatcounter) return; if (gcReady) gcSend(v); else gcQueue.push(v); }

function boot() {
  if (!live) return;
  if (test) gcReady = true; // a test brings its own stubs for goatcounter and gtag, and no script is added
  const add = (src, attrs) => { const s = document.createElement('script'); s.async = true; s.src = src; for (const k in attrs || {}) s.setAttribute(k, attrs[k]); if (!test) document.head.appendChild(s); return s; };
  if (CFG.ga) {
    window.dataLayer = window.dataLayer || []; if (!test) window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // What Google is told about the page: the address without the part after the # (a visitor's own map lives there), and a fixed
    // title (the title of a shared map carries the names that were typed). Nothing here is taken from the visitor.
    window.gtag('config', CFG.ga, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: LINKED ? location.origin + PATH : location.href.split('#')[0], page_title: MAP });
    add('https://www.googletagmanager.com/gtag/js?id=' + CFG.ga);
  }
  // (the Cloudflare beacon may read the whole address: it is not loaded by this page when the address carries a map after the #, or is a short link)
  if (CFG.cloudflare && location.hash.length <= 1 && !LINKED) add('https://static.cloudflareinsights.com/beacon.min.js', { 'data-cf-beacon': JSON.stringify({ token: CFG.cloudflare }) });
  // no_onload: the page view is sent by visit() with a clean path, so the many ?v=..&sel=.. states do not each become a page
  if (CFG.goatcounter) add('https://gc.zgo.at/count.js', { 'data-goatcounter': CFG.goatcounter, 'data-goatcounter-settings': '{"no_onload":true}' }).onload = () => { gcReady = true; gcQueue.splice(0).forEach(gcSend); };
}

// params: every value passes through val(); path: the values that also go into the GoatCounter row (in order)
export function track(name, params = {}, path = []) {
  const p = { map: MAP };
  for (const k in params) { const v = val(params[k], /^(code|filter)$/.test(k)); if (v !== '') p[k] = v; }
  const row = [MAP, name].concat(path.map(x => val(x, /^[A-Z]{3}$|^[A-Z]{2}-[A-Z]{2}$/.test(String(x)))).filter(Boolean)).join('/');
  state.log.push({ name, params: p, gc: row });
  if (state.log.length > 300) state.log.shift();
  if (!live) return;
  gc({ event: true, path: row, title: row.replace(/\//g, ' ') });
  if (CFG.ga && typeof window.gtag === 'function') window.gtag('event', name, p);
}

// The visit: language, device, how the visitor arrived. Campaign values come from the link (utm_*), referrer is the host only.
const INITIAL = location.search; // the address as it arrived
export function visit({ lang, entry }) {
  const q = new URLSearchParams(INITIAL), g = k => val(q.get(k) || '');
  let ref = ''; try { ref = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) { }
  if (ref === location.hostname.replace(/^www\./, '')) ref = '';
  const coarse = matchMedia('(pointer: coarse)').matches, device = !coarse ? 'desktop' : Math.min(innerWidth, innerHeight) <= 820 ? 'mobile' : 'tablet';
  const source = g('utm_source'), medium = g('utm_medium'), campaign = g('utm_campaign');
  if (live) gc({ path: PATH, title: MAP }); // the page view; GoatCounter reads the referrer and utm_* from the address itself. A fixed title: the title of a shared map carries the names that were typed
  track('visit', { lang, device, entry, source, medium, campaign, ref: val(ref), has_utm: source || medium || campaign ? 'yes' : 'no' }, [lang, device, entry]);
  if (source || medium || campaign) track('campaign', { source, medium, campaign }, [source || 'none', medium || 'none', campaign || 'none']);
  if (ref) track('referrer', { ref: val(ref) }, [ref]);
}

// The maker's own actions (mine.js only dispatches the name of the action, never a place or a name): counted under the shared names.
const MAKER = { make_open: ['open_maker'], view_shared: ['open_shared'], view_short: ['open_shared', 'short'], remix: ['remix_map'], share_copy: ['copy_link', 'make'], share_image: ['save_image', 'make'], share_x: ['share_x', 'make'],
  short_create: ['make_short_link'], short_copy: ['copy_link', 'short'], short_delete: ['delete_short_link'],
  short_claim: ['open_edit_link'], short_edit_copy: ['save_edit_link', 'copy'], short_edit_send: ['save_edit_link', 'send'] };
addEventListener('been:track', e => { const m = MAKER[e.detail && e.detail.name]; if (m) track(m[0], m[1] ? { scope: m[1] } : {}, m[1] ? [m[1]] : []); });
boot();
