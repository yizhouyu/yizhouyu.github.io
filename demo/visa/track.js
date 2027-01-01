// Anonymous usage counts for this page (owner's decision, 2026-12-03; see ANALYTICS.md in the source folder).
// What is sent: the page was opened (language, phone or computer, how it was reached) and which features were used.
// What is never sent: anything typed, IP-derived data of our own, names, e-mail, free text. Every value is a short code
// made of letters, digits, _ . - (see val()). The services are the ones the main site already uses: GoatCounter (no cookies),
// the Google tag and the Cloudflare beacon.
// Nothing is sent unless the page runs on yizhouyu.dev in a normal browser: not on localhost or a preview, not in
// automated browsers (navigator.webdriver), not when the visitor sets Do Not Track or Global Privacy Control.
//
// Event names: lower-case words joined by _, verb first (pick_identity, copy_link, open_place). The same name means the same thing
// on every map page; the `map` parameter says which page. GoatCounter has no parameters, so each event is one path row:
//   <map>/<event>/<value>/<value>      e.g.  visa/open_place/JPN/gc_3plus
// Filter that list by "visa/open_place" to get the total and the breakdown.
// What actually reaches the services (bare path, utm_* codes, the referrer's host; never ?parameters, the #state or a referrer
// path) is decided in send.js, the one shared with every other demo (copied from demos/_shared by sync.py; never edit the copy).
import { SITE, count, load, prepare } from './send.js?v=7dc48c8d';
prepare(); // Cloudflare's beacons: one report per visit, the referrer's origin only (send.js); on every visit, it sends nothing
export const MAP = 'visa';

const test = typeof window.__trackTest === 'object' && window.__trackTest; // set only by the automated test, which stubs gtag and goatcounter
const dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
// the owner's own browser: open the page once with ?notrack=1 to stop counting there, ?notrack=0 to count again
let optout = false; try { const m = location.search.match(/[?&]notrack=([01])/); if (m) localStorage.setItem('visa.notrack', m[1]); optout = localStorage.getItem('visa.notrack') === '1'; } catch (e) { }
const robot = navigator.webdriver || /HeadlessChrome|Lighthouse/i.test(navigator.userAgent);
export const live = !!(test && test.live) || (location.hostname === SITE.host && !robot && !dnt && !optout);
const state = window.__track = { live, log: [] }; // what the page decided to count (kept in memory only, so a test can read it)

// one short code: letters, digits, _ . - ; anything else is dropped, so free text cannot get through by accident
const val = (v, keepCase) => { let s = String(v == null ? '' : v); if (!keepCase) s = s.toLowerCase(); return s.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40); };

// the automated test (window.__trackTest) stubs goatcounter.count and gtag; everywhere else send.js sends
function gc(v) { if (test) { if (window.goatcounter && typeof window.goatcounter.count === 'function') window.goatcounter.count(v); } else count(v); }

function boot() {
  if (!live || test) return;
  load({ page: '/demo/visa/' });
}

// params: every value passes through val(); path: the values that also go into the GoatCounter row (in order)
export function track(name, params = {}, path = []) {
  const p = { map: MAP };
  for (const k in params) { const v = val(params[k], /^(code|region|filter)$/.test(k) ? true : false); if (v !== '') p[k] = v; }
  const row = [MAP, name].concat(path.map(x => val(x, true)).filter(Boolean)).join('/');
  state.log.push({ name, params: p, gc: row });
  if (state.log.length > 300) state.log.shift();
  if (!live) return;
  gc({ event: true, path: row, title: row.replace(/\//g, ' ') });
  if (typeof window.gtag === 'function') window.gtag('event', name, p);
}

// The visit: language, device, how the visitor arrived. Campaign values come from the link (utm_*), referrer is the host only.
export function visit({ lang, entry }) {
  const q = new URLSearchParams(location.search), g = k => val(q.get(k) || '');
  let ref = ''; try { ref = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) { }
  if (ref === location.hostname.replace(/^www\./, '')) ref = '';
  const coarse = matchMedia('(pointer: coarse)').matches, device = !coarse ? 'desktop' : Math.min(innerWidth, innerHeight) <= 820 ? 'mobile' : 'tablet';
  const source = g('utm_source'), medium = g('utm_medium'), campaign = g('utm_campaign');
  if (live) gc({ path: '/demo/visa/' }); // the page view, with the referrer's host and the utm_* codes (send.js)
  track('visit', { lang, device, entry, source, medium, campaign, ref: val(ref), has_utm: source || medium || campaign ? 'yes' : 'no' }, [lang, device, entry]);
  if (source || medium || campaign) track('campaign', { source, medium, campaign }, [source || 'none', medium || 'none', campaign || 'none']);
  if (ref) track('referrer', { ref: val(ref) }, [ref]);
}
boot();
