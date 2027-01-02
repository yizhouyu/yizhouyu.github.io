// Checks for /vlogs/ (the travel vlog map).
//   npm i --no-save playwright-core    (once; it drives the Chrome that is installed)
//   node --test tests/*.test.mjs
// The browser checks are skipped when playwright-core or Chrome is not there; the data and launch checks always run.
// VLOGS_URL=https://yizhouyu.dev/vlogs/ runs the browser checks against the live page.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { readFile, mkdtemp, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { STOPS, REGIONS, EPISODES } = await import(new URL('../vlogs/episodes.js', import.meta.url));
const VLOGS = EPISODES.filter(e => !e.kind); // the explainers are on the page, but not in the numbers of travel vlogs

/* ---------- data ---------- */
test('data: episodes.js is up to date with the two data files, and every public travel vlog has a place', () => {
  execFileSync('python3', [join(ROOT, 'tools/build_vlogs.py'), '--check'], { cwd: ROOT, stdio: 'pipe' });
});
test('data: every episode has a place, an English title, a length, and a month only when known', () => {
  assert.ok(EPISODES.length >= 100);
  const ids = new Set();
  for (const e of EPISODES) {
    assert.match(e.id, /^[A-Za-z0-9_-]{11}$/);
    assert.ok(!ids.has(e.id), 'duplicate ' + e.id); ids.add(e.id);
    assert.ok(e.at.length >= 1 && e.at.every(s => STOPS[s]), e.id);
    assert.ok(e.zh && e.en, e.id);
    // placed automatically (not confirmed yet) and YouTube has no English title: the Chinese one stands in until his row
    if (!e.auto) assert.ok(!/[㐀-鿿]/.test(e.en), 'Chinese in the English title of ' + e.id + ': ' + e.en);
    assert.ok(e.s > 30, e.id);
    assert.ok(REGIONS[e.r], e.id);
    if ('when' in e) assert.match(e.when, /^20\d\d-(0[1-9]|1[0-2])$/, e.id);
  }
});
test('data: every place is on the earth where its state or country is, and is used', () => {
  // rough boxes: enough to catch a swapped latitude and longitude, or a sign
  const box = { 'US-AK': [51, 72, -180, -129], 'US-HI': [18, 23, -161, -154], PRI: [17.8, 18.6, -67.5, -65.2], VIR: [17.6, 18.5, -65.1, -64.5], MEX: [14, 33, -118, -86], GTM: [13.5, 18, -92.5, -88], BLZ: [15.8, 18.6, -89.3, -87.4], CRI: [8, 11.3, -86, -82.5], 'CN-SH': [30.6, 31.9, 120.8, 122.2], 'CN-ZJ': [27, 31.2, 118, 123] };
  const used = new Set(EPISODES.flatMap(e => e.at));
  for (const [k, s] of Object.entries(STOPS)) {
    const [lat, lon] = s.ll, b = box[s.in] || (/^US-/.test(s.in) ? [24, 50, -125, -66] : null);
    assert.ok(b, k + ': unknown area ' + s.in);
    // a region's own pin (an episode placed automatically, build_vlogs.auto) is the centre of its places, maybe at sea
    if (!k.startsWith('area-')) assert.ok(lat >= b[0] && lat <= b[1] && lon >= b[2] && lon <= b[3], k + ' is not in ' + s.in);
    assert.ok(used.has(k), k + ' has no episode');
    assert.ok(s.zh && s.en && !/[㐀-鿿]/.test(s.en), k);
  }
});

/* ---------- the launch switch ---------- */
// /vlogs/ went public on 2026-12-05 (the owner's call): tools/vlogs_launch.py on made the four changes together
test('launch: the page is public (no noindex, in the sitemap, linked from the home page, /vlog/ redirects to it)', () => {
  const out = execFileSync('python3', [join(ROOT, 'tools/vlogs_launch.py')], { cwd: ROOT }).toString();
  assert.match(out, /\bpublic\b/);
});
test('launch: running "on" again changes nothing, and the home link comes from vlog_places.json', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vlogs-launch-'));
  try {
    const files = ['index.html', 'sitemap.xml', 'vlogs/index.html', 'tools/vlog_places.json', 'vlog/index.html'];
    for (const p of ['index.html', 'sitemap.xml', 'vlogs', 'vlog', 'tools', 'blog', 'assets', 'trip']) await cp(join(ROOT, p), join(dir, p), { recursive: true });
    const before = await Promise.all(files.map(f => readFile(join(dir, f), 'utf8')));
    const out = execFileSync('python3', [join(ROOT, 'tools/vlogs_launch.py'), '--root', dir, 'on'], { cwd: ROOT }).toString();
    assert.match(out, /\bpublic\b/);
    const after = await Promise.all(files.map(f => readFile(join(dir, f), 'utf8')));
    files.forEach((f, i) => assert.equal(after[i], before[i], f + ' changed'));
    assert.match(await readFile(join(ROOT, 'tools/vlog_places.json'), 'utf8'), /"href": "\/vlogs\/"/);
    const home = await readFile(join(ROOT, 'index.html'), 'utf8');
    const block = home.slice(home.indexOf('<!-- vlogs:home'), home.indexOf('<!-- /vlogs:home -->'));
    assert.match(block, /<a class="lnk" href="\/vlogs\/"><span lang="en">Vlog map<\/span><span lang="zh-Hans">旅行视频地图<\/span> →<\/a>/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

/* ---------- in a browser ---------- */
let chromium = null;
try { ({ chromium } = await import('playwright-core')); } catch (e) { }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  try {
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p.endsWith('/')) p += 'index.html';
    const b = await readFile(join(ROOT, p));
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b);
  } catch (e) { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = process.env.VLOGS_URL || 'http://127.0.0.1:' + server.address().port + '/vlogs/';
let browser = null;
if (chromium) { try { browser = await chromium.launch({ channel: 'chrome', downloadsPath: `/tmp/homepage-test-dl-${process.pid}` }); } catch (e) { try { browser = await chromium.launch({ downloadsPath: `/tmp/homepage-test-dl-${process.pid}` }); } catch (e2) { } } }
const skip = browser ? false : 'playwright-core or Chrome is not available';
test.after(async () => { if (browser) await browser.close(); server.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const LAPTOP = { viewport: { width: 1024, height: 700 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const SHORT = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }; // a small phone, or the X app's browser
const NARROW = { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
async function open(opts, q, init) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [];
  await ctx.route(/googletagmanager\.com|cloudflareinsights\.com|gc\.zgo\.at|goatcounter\.com/, r => r.abort()); // never count a test visit
  await ctx.route(/i\.ytimg\.com/, r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#888"/></svg>' }));
  await ctx.route(/youtube\.com\/watch/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>youtube</p>' }));
  if (init) await page.addInitScript(init);
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_/.test(m.text())) errors.push(m.text()); });
  await page.goto(base + '?still=1&' + q);
  await page.waitForFunction(() => window.__vlogs && window.__vlogs.map && document.querySelector('#load').hidden);
  // the display font arriving late is not something a tap did: wait for its stylesheet and the font itself (or give up after 5 s)
  await page.waitForFunction(() => [...document.styleSheets].some(s => /Archivo/.test(s.href || '')) && document.fonts.check('900 40px Archivo'), null, { timeout: 5000 }).catch(() => { });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  return { page, ctx, errors };
}
// where everything is: picking a place or a region, and closing the card, must move nothing (the card only comes and goes over the list)
const layout = page => page.evaluate(() => {
  const q = n => Math.round(n * 10) / 10;
  const r = s => [...document.querySelectorAll(s)].slice(0, 8).map(e => { const b = e.getBoundingClientRect(); return [s, q(b.x), q(b.y), q(b.width), q(b.height)].join(' '); });
  return { boxes: ['#top', '#head', '#tabs', '#stat', '#stage', '#map', '#zoom', '#side', '#regions', '.chip', '#list .row'].flatMap(r), scroll: [scrollX, scrollY, document.documentElement.scrollWidth] };
});
const spot = (page, key) => page.evaluate(key => { // the pin of a place, in page pixels (it may share a numbered pin)
  const st = window.__vlogs.map.state(), b = document.querySelector('#map').getBoundingClientRect();
  const c = st.clusters.find(c => c.keys.includes(key));
  return c && { x: b.x + c.x, y: b.y + c.y, keys: c.keys };
}, key);
async function tapPlace(page, touch, key) {
  for (let i = 0; i < 10; i++) { // a numbered pin of several places zooms in (and lists them); tap again until the place has its own pin
    const p = await spot(page, key); assert.ok(p, 'no pin for ' + key);
    if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
    if (await page.evaluate(k => !document.querySelector('#card').hidden && window.__vlogs.S.sel === k, key)) return;
  }
  assert.fail('the card of ' + key + ' did not open');
}
const visibleText = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null || e === document.body).map(e => e.innerText).join('\n'), sel);

for (const [name, opts] of [['desktop', DESKTOP], ['laptop', LAPTOP], ['phone', PHONE], ['short phone 390x664', SHORT]]) {
  const touch = !!opts.hasTouch;
  test(`${name}: every region button is in sight (desktop wraps into rows, phone scrolls one row)`, { skip }, async () => {
    for (const lang of ['zh', 'en']) for (const view of ['us', 'world']) {
      const { page, ctx, errors } = await open(opts, `lang=${lang}&theme=light${view === 'world' ? '&v=world' : ''}`);
      const r = await page.evaluate(() => { const b = document.querySelector('#regions'), br = b.getBoundingClientRect();
        const chips = [...b.querySelectorAll('.chip')].map(c => c.getBoundingClientRect());
        return { sw: b.scrollWidth, cw: b.clientWidth, n: chips.length, in: chips.every(c => c.left >= br.left - 0.5 && c.right <= br.right + 0.5), rows: new Set(chips.map(c => Math.round(c.top))).size, one: chips.every(c => c.height < 48) }; });
      assert.ok(r.n > 3 && r.one, `${lang} ${view}: chips`);
      if (touch) assert.equal(r.rows, 1, `${lang} ${view}: the phone keeps one row`);
      else { assert.ok(r.sw <= r.cw && r.in, `${lang} ${view}: a region button is cut off or needs sideways scrolling`); assert.ok(r.rows >= 1); }
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
  test(`${name}: opening and closing a place moves nothing on the page`, { skip }, async () => {
    for (const lang of ['zh', 'en']) {
      const { page, ctx, errors } = await open(opts, 'lang=' + lang + '&theme=light');
      for (const key of ['santa-fe', 'nyc', 'kona', 'st-john']) {
        const before = await layout(page);
        await tapPlace(page, touch, key);
        assert.deepEqual((await layout(page)).boxes, before.boxes, `${lang} ${key}: the page moved when the card opened`);
        await page.click('#card .x');
        await page.waitForTimeout(100);
        assert.ok(await page.evaluate(() => document.querySelector('#card').hidden));
        assert.deepEqual((await layout(page)).boxes, before.boxes, `${lang} ${key}: the page moved when the card closed`);
        await page.evaluate(() => window.__vlogs.map.home(0));
      }
      // a list row's place button opens the card too, and the list does not move under it
      const loc = page.locator('#list .row .loc').nth(2);
      await loc.scrollIntoViewIfNeeded(); // then under the sticky nav, map strip and regions, where a finger can reach it
      await loc.evaluate(e => scrollBy(0, e.getBoundingClientRect().top - document.querySelector('#regions').getBoundingClientRect().bottom - 60)); await page.waitForTimeout(100);
      const before = await layout(page);
      await loc.click();
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(() => !document.querySelector('#card').hidden));
      assert.deepEqual((await layout(page)).boxes, before.boxes, lang + ': the page moved when a row showed its place');
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
  test(`${name}: choosing a region keeps the regions bar where it is and fits the map to it`, { skip }, async () => {
    const { page, ctx, errors } = await open(opts, 'lang=zh&theme=light');
    const bar = async () => page.evaluate(() => { const b = document.querySelector('#regions').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
    const head = async () => page.evaluate(() => { const b = document.querySelector('#head').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
    const b0 = await bar(), h0 = await head();
    for (const i of [1, 3, 0]) { // Hawaii (US, in an inset), the Southwest, Alaska
      await page.evaluate(i => window.__vlogs.setRegion(i), i);
      await page.waitForTimeout(500);
      assert.deepEqual(await bar(), b0); assert.deepEqual(await head(), h0);
      const n = await page.evaluate(() => document.querySelectorAll('#list .row').length);
      assert.equal(n, EPISODES_IN(i), 'rows of region ' + i);
      // every pin of the region is inside the map
      const out = await page.evaluate(() => { const st = window.__vlogs.map.state(); return st.clusters.filter(c => c.x < 0 || c.y < 0 || c.x > st.cw || c.y > st.ch).length; });
      assert.equal(out, 0);
    }
    // Mexico is outside the US map: the world map comes up
    await page.evaluate(i => window.__vlogs.setRegion(i), REGIONS.findIndex(r => r.en === 'Mexico'));
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.__vlogs.S.view), 'world');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}
const EPISODES_IN = i => EPISODES.filter(e => e.r === i).length;

for (const [name, opts] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  test(`${name}: English page is all English; Chinese page has no English sentences`, { skip }, async () => {
    for (const theme of ['light', 'dark']) {
      // English: no Chinese anywhere (not even the channel's name: the heading says "my YouTube channel"), the switch to
      // Chinese apart (written in Chinese, as on /trip/); the tab's title and About too
      let { page, ctx } = await open(opts, 'lang=en&theme=' + theme);
      await page.evaluate(() => window.__vlogs.openStop('mexico-city', {}));
      await page.evaluate(() => window.__vlogs.openStop('teotihuacan', {}));
      const noZh = (txt, where) => assert.ok(!/[㐀-鿿]/.test(txt), 'Chinese on the English page (' + where + '): ' + (txt.match(/.{0,30}[㐀-鿿].{0,30}/) || [''])[0]);
      noZh((await visibleText(page, 'body')).replace(/^中文$/m, ''), 'page');
      noZh(await page.title(), 'title');
      await page.click('#aboutb'); await page.waitForTimeout(100);
      noZh(await page.evaluate(() => document.querySelector('#about').innerText), 'About');
      await ctx.close();
      // Chinese: the interface itself (not the video titles, which are YouTube's) uses no English words but names
      ({ page, ctx } = await open(opts, 'lang=zh&theme=' + theme));
      await page.evaluate(() => window.__vlogs.openStop('santa-fe', {}));
      const txt = await page.evaluate(() => {
        const skipSel = '#app .tt, dialog .tt'; // the titles of the videos, as they are on YouTube (a closed dialog is not shown: the text for crawlers in About)
        const walk = n => n.nodeType === 3 ? (n.parentElement.closest(skipSel) || n.parentElement.closest('[hidden], dialog:not([open])') || !n.parentElement.getClientRects().length ? '' : n.textContent) : /^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.nodeName) ? '' : [...n.childNodes].map(walk).join(' ');
        return walk(document.body) + ' ' + [...document.querySelectorAll('[aria-label],[title]')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || '')).join(' ');
      });
      const names = w => !/^(YouTube|Yizhou|YZY|EN|English|yizhouyu\.dev|Belleayre|El|Yunque|Punaluʻu|JavaScript)$/.test(w);
      const words = (txt.match(/[A-Za-z][A-Za-z'’.]+/g) || []).filter(names);
      assert.deepEqual(words, [], 'English words in the Chinese interface');
      // About in Chinese: only names (the channel, YouTube, the base maps)
      await page.click('#aboutb'); await page.waitForTimeout(100);
      const about = await page.evaluate(() => document.querySelector('#about').innerText);
      assert.deepEqual((about.match(/[A-Za-z][A-Za-z'’.-]+/g) || []).filter(w => names(w) && !/^(Natural|Earth|world-atlas)$/.test(w)), [], 'English words in the Chinese About');
      await ctx.close();
    }
  });
}

test('nothing says "scratch"; nothing shows a placeholder for missing information', { skip }, async () => {
  for (const lang of ['zh', 'en']) {
    const { page, ctx } = await open(PHONE, 'lang=' + lang + '&theme=light');
    const html = await page.content();
    assert.ok(!/scratch|刮/i.test(html.replace(/https?:\/\/[^"' ]+/g, '')), 'the word scratch is on the page');
    const txt = await visibleText(page, 'body');
    assert.ok(!/undefined|null|NaN|未知|Unknown|TBD|—\s*$/m.test(txt), 'a placeholder on the page');
    // an episode with no month says only its length (no empty date, no dash)
    const noMonth = EPISODES.find(e => !e.when);
    if (noMonth) {
      const mt = await page.evaluate(id => document.querySelector(`#list .row[data-video="${id}"] .mt`).textContent, noMonth.id);
      assert.ok(!/^\s*·|·\s*$/.test(mt), mt);
    }
    // every meta line is a month and a length, or a length
    const metas = await page.evaluate(() => [...document.querySelectorAll('#list .mt')].map(e => e.textContent));
    for (const m of metas) assert.match(m, lang === 'zh' ? /^(讲解 · )?(20\d\d年\d{1,2}月 · )?\d+ 分钟$/ : /^(Explainer · )?([A-Z][a-z]{2} 20\d\d · )?\d+ min$/);
    await ctx.close();
  }
});

test('a place name is never broken across two lines (in the list, the card and "also in this episode")', { skip }, async () => {
  for (const [opts, lang] of [[SHORT, 'zh'], [SHORT, 'en'], [NARROW, 'en'], [DESKTOP, 'en']]) {
    const { page, ctx } = await open(opts, 'lang=' + lang + '&theme=light');
    const broken = async () => page.evaluate(() => [...document.querySelectorAll('.pl, .al, .cnn, .cc, .gn, .chip')].filter(e => e.offsetParent && e.getClientRects().length > 1 || (e.offsetParent && e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight || 20) * 1.6 && !e.classList.contains('chip'))).map(e => e.textContent));
    assert.deepEqual(await broken(), []);
    for (const key of ['santa-fe', 'joshua-tree', 'kona', 'columbia-gorge', 'meteor-crater', 'punaluu', 'el-paso']) {
      await page.evaluate(k => window.__vlogs.openStop(k, {}), key);
      assert.deepEqual(await broken(), [], key);
      // and nothing in the card runs out of it
      const over = await page.evaluate(() => { const c = document.querySelector('#card'), r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > r.right + 0.5).map(e => e.className || e.tagName); });
      assert.deepEqual(over, [], key + ': something runs out of the card');
    }
    await ctx.close();
  }
});

test('phones: no sideways scrolling, 44px targets, form fields at least 16px, the map strip and the first episode in the first screen', { skip }, async () => {
  for (const opts of [SHORT, NARROW, PHONE]) for (const lang of ['zh', 'en']) {
    const { page, ctx } = await open(opts, 'lang=' + lang + '&theme=light');
    const m = await page.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect();
      const small = [...document.querySelectorAll('#top a, #top button, #tabs button, .chip, #zoom button, .loc')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => e.id || e.className);
      const inputs = [...document.querySelectorAll('input, select, textarea')].filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).length;
      return { sw: document.documentElement.scrollWidth, vw: innerWidth, vh: innerHeight, stage: r('#stage'), row: r('#list .row'), small, inputs };
    });
    assert.ok(m.sw <= m.vw, 'sideways scroll ' + m.sw);
    assert.ok(m.stage.height >= 200, 'map strip ' + m.stage.height);
    assert.ok(m.row.top < m.vh - 60, 'the first episode starts at ' + m.row.top + ' of ' + m.vh);
    assert.deepEqual(m.small, []);
    assert.equal(m.inputs, 0);
    // with a card open, the whole map strip stays in view above it
    await page.evaluate(() => window.__vlogs.openStop('seattle', {}));
    const c = await page.evaluate(() => [document.querySelector('#stage').getBoundingClientRect().bottom, document.querySelector('#card').getBoundingClientRect().top]);
    assert.ok(c[1] >= c[0] - 1, 'the card covers the map');
    // and after scrolling the page, it follows the strip
    await page.evaluate(() => window.__vlogs.closeCard());
    await page.evaluate(() => scrollTo(0, 400));
    await page.evaluate(() => window.__vlogs.openStop('seattle', {}));
    const c2 = await page.evaluate(() => [document.querySelector('#stage').getBoundingClientRect().bottom, document.querySelector('#card').getBoundingClientRect().top]);
    assert.ok(Math.abs(c2[1] - c2[0]) <= 1, 'card ' + c2);
    await ctx.close();
  }
});

test('counting: opening a place and going to YouTube are counted with the video id only; a test or local visit sends nothing', { skip }, async () => {
  const { page, ctx, errors } = await open(DESKTOP, 'lang=en&theme=light', () => { window.__trackTest = { live: true }; window.goatcounter = { count: v => (window.__gc = window.__gc || []).push(v) }; window.gtag = (...a) => (window.__ga = window.__ga || []).push(a); });
  await tapPlace(page, false, 'santa-fe');
  const id = EPISODES.find(e => e.at.includes('santa-fe')).id;
  const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }), page.click('#card .ceps .ep .th')]);
  await popup.close();
  await page.click('#card .x');
  const [popup2] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }), page.locator('#list .row .ep').first().click()]);
  await popup2.close();
  const log = await page.evaluate(() => window.__track.log.map(x => x.gc));
  assert.ok(log.includes('vlogs/visit/en/desktop'), log.join(' '));
  assert.ok(log.includes('vlogs/open_place/santa-fe/map'), log.join(' '));
  assert.ok(log.includes('vlogs/watch_youtube/' + id + '/card'), log.join(' '));
  assert.ok(log.some(x => /^vlogs\/watch_youtube\/[A-Za-z0-9_-]{11}\/list$/.test(x)), log.join(' '));
  const gc = await page.evaluate(() => (window.__gc || []).map(x => x.path));
  assert.ok(gc.includes('vlogs/watch_youtube/' + id + '/card'));
  for (const row of log) assert.match(row, /^vlogs(\/[A-Za-z0-9_.-]+)+$/);
  assert.deepEqual(errors, []);
  await ctx.close();
  // without the test switch, a local page counts nothing (no script is added)
  const o = await open(DESKTOP, 'lang=en');
  assert.equal(await o.page.evaluate(() => window.__track.live), false);
  assert.equal(await o.page.evaluate(() => [...document.scripts].filter(s => /goatcounter|zgo|googletagmanager|cloudflareinsights/.test(s.src)).length), 0);
  await o.ctx.close();
});

test('every pin lands in its own state or country (the insets included)', { skip }, async () => {
  const { page, ctx } = await open(DESKTOP, 'lang=en&theme=light');
  const bad = await page.evaluate(() => {
    const { scenes } = window.__vlogs, out = [];
    // a point inside the shape of the state (US map) or the country (world map) it belongs to
    const ctx2 = document.createElement('canvas').getContext('2d');
    for (const [view, sc] of Object.entries(scenes)) {
      for (const p of window.__vlogsPins(view)) {
        if (p.key === 'culebra') continue; // too small for the 1:50m base map: the pin stands in the sea where the island is
        const code = p.in, f = view === 'us' ? sc.feats.find(f => f.key === code || (code === 'PRI' && f.name === 'Puerto Rico') || (code === 'VIR' && f.name === 'U.S. Virgin Is.')) : null;
        if (!f) continue;
        // a coastal city may sit just off the simplified shoreline: allow a few map units
        let ok = false;
        for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [4, 0], [-4, 0], [0, 4], [0, -4]]) if (ctx2.isPointInPath(f.path, p.x + dx, p.y + dy, 'evenodd')) ok = true;
        if (!ok) out.push(view + ' ' + p.key + ' ' + code);
      }
    }
    return out;
  });
  assert.deepEqual(bad, []);
  await ctx.close();
});

/* ---------- tapping a state or a country ---------- */
// a point inside the shape of a place (by its /trip/ id), away from every pin, in page pixels
const landSpot = (page, pid) => page.evaluate(pid => {
  const { scenes, S, map } = window.__vlogs, st = map.state(), bx = document.querySelector('#map').getBoundingClientRect();
  const probe = document.createElement('canvas').getContext('2d');
  let best = null;
  for (const f of scenes[S.view].feats.filter(f => f.pid === pid)) for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) {
    const mx = f.box[0] + (f.box[2] - f.box[0]) * i / 40, my = f.box[1] + (f.box[3] - f.box[1]) * j / 40;
    if (!probe.isPointInPath(f.path, mx, my, 'evenodd')) continue;
    const x = mx * st.k + st.tx, y = my * st.k + st.ty;
    if (x < 8 || y < 8 || x > st.cw - 60 || y > st.ch - 8) continue; // not under the zoom buttons
    const d = Math.min(1e9, ...st.clusters.map(c => Math.hypot(c.x - x, c.y - y) - c.r));
    if (d > 18 && (!best || d > best.d)) best = { d, x, y };
  }
  return best && { x: bx.x + best.x, y: bx.y + best.y };
}, pid);
// [view, /trip/ id of the shape tapped, its name in Chinese, in English, has episodes]
const LANDS = [
  ['us', 'US-TX', '得克萨斯', 'Texas', true],
  ['us', 'US-KS', '堪萨斯', 'Kansas', false],
  ['us', 'PRI', '波多黎各', 'Puerto Rico', true],
  ['world', 'CHN', '中国', 'China', true],
  ['world', 'CAN', '加拿大', 'Canada', false],
  ['world', 'JPN', '日本', 'Japan', false],
];
for (const [name, opts] of [['desktop', DESKTOP], ['phone 390', PHONE], ['short phone 390x664', SHORT]]) {
  const touch = !!opts.hasTouch;
  test(`${name}: tapping a state or a country shows its name, in the page's language, on one line, and nothing moves`, { skip }, async () => {
    for (const lang of ['zh', 'en']) for (const theme of ['light', 'dark']) {
      const { page, ctx, errors } = await open(opts, `lang=${lang}&theme=${theme}`);
      for (const [view, pid, zh, en, has] of LANDS) {
        if (touch && pid === 'PRI') continue; // on a phone the island is all pins (a tap there opens San Juan): the computer covers it
        if (await page.evaluate(() => window.__vlogs.S.view) !== view) { await page.evaluate(v => window.__vlogs.setView(v), view); await page.waitForTimeout(150); }
        const p = await landSpot(page, pid); assert.ok(p, 'no free spot in ' + pid);
        const before = await layout(page);
        if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
        await page.waitForTimeout(150);
        const got = await page.evaluate(() => { const n = document.querySelector('#card:not([hidden]) .cnn'); return n && { text: n.textContent, lines: n.getClientRects().length, fits: n.scrollWidth <= n.clientWidth + 0.5, h: n.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(n).lineHeight), rows: document.querySelectorAll('#card .ceps li').length, none: !!document.querySelector('#card .none') }; });
        assert.ok(got, `${lang} ${pid}: no card`);
        assert.equal(got.text, lang === 'zh' ? zh : en, `${lang} ${pid}`);
        assert.ok(got.lines === 1 && got.fits && got.h < got.lh * 1.5, `${lang} ${pid}: the name does not sit on one line`);
        assert.equal(got.rows > 0, has, `${lang} ${pid}: episodes`);
        assert.equal(got.none, !has, `${lang} ${pid}: the line for a place with no videos`);
        assert.deepEqual((await layout(page)).boxes, before.boxes, `${lang} ${pid}: the page moved`);
        await page.click('#card .x'); await page.waitForTimeout(80);
        assert.deepEqual((await layout(page)).boxes, before.boxes, `${lang} ${pid}: the page moved when the card closed`);
      }
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
}
test('names follow /trip/: Taiwan, Hong Kong and Macao are China on the world map, Puerto Rico the United States', { skip }, async () => {
  const { page, ctx } = await open(DESKTOP, 'lang=zh&theme=light&v=world');
  const names = await page.evaluate(() => {
    const { scenes, landName } = window.__vlogs, w = scenes.world;
    const by = n => w.feats.find(f => f.name === n);
    return ['Taiwan', 'Hong Kong', 'Macao', 'Puerto Rico', 'France'].map(n => by(n) ? landName(by(n)) : '(none)');
  });
  for (const [n, want] of [['Taiwan', '中国'], ['Hong Kong', '中国'], ['Macao', '中国'], ['Puerto Rico', '美国'], ['France', '法国']]) {
    const got = names[['Taiwan', 'Hong Kong', 'Macao', 'Puerto Rico', 'France'].indexOf(n)];
    if (got !== '(none)') assert.equal(got, want, n);
  }
  await ctx.close();
});

/* ---------- the map and the list follow each other (review 2026-12-05 #11) ---------- */
const isUSCode = c => /^US-/.test(c) || c === 'PRI' || c === 'VIR';
const US_REGIONS = REGIONS.map((r, i) => EPISODES.filter(e => e.r === i).every(e => e.at.every(k => isUSCode(STOPS[k].in))));
test('the list, the regions and the count follow the US / World switch', { skip }, async () => {
  for (const opts of [DESKTOP, PHONE]) {
    const { page, ctx, errors } = await open(opts, 'lang=en&theme=light');
    const now = () => page.evaluate(() => ({
      view: window.__vlogs.S.view,
      rows: [...document.querySelectorAll('#list .row')].map(r => r.dataset.video),
      chips: [...document.querySelectorAll('#regions .chip span')].map(s => s.textContent),
      all: document.querySelector('#regions .chip b').textContent, num: document.querySelector('#num').textContent,
    }));
    const usEps = EPISODES.filter(e => US_REGIONS[e.r]);
    let s = await now();
    assert.equal(s.view, 'us');
    assert.equal(s.rows.length, usEps.length, 'the US list');
    assert.deepEqual(s.rows.filter(id => !usEps.some(e => e.id === id)), [], 'an episode from outside the US on the US list');
    assert.ok(!s.chips.includes('China') && !s.chips.includes('Mexico'), s.chips.join(','));
    // the big number is every travel vlog on both maps (the number people were told); "All" counts the map shown
    assert.equal(s.all, String(usEps.length)); assert.equal(s.num, String(VLOGS.length));
    await page.click('#t-world'); await page.waitForTimeout(150);
    s = await now();
    assert.equal(s.rows.length, EPISODES.length); assert.ok(s.chips.includes('China')); assert.equal(s.num, String(VLOGS.length));
    // a region off the US map: back on the US map, the list is all of the US again
    await page.evaluate(i => window.__vlogs.setRegion(i), REGIONS.findIndex(r => r.en === 'China'));
    await page.waitForTimeout(150);
    await page.click('#t-us'); await page.waitForTimeout(150);
    s = await now();
    assert.equal(await page.evaluate(() => window.__vlogs.S.region), -1);
    assert.equal(s.rows.length, usEps.length);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  // a link to a region off the US map opens the world map
  const { page, ctx } = await open(DESKTOP, 'lang=en&r=' + REGIONS.findIndex(r => r.en === 'Mexico'));
  assert.equal(await page.evaluate(() => window.__vlogs.S.view), 'world');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#list .row').length), EPISODES.filter(e => REGIONS[e.r].en === 'Mexico').length);
  await ctx.close();
});

for (const [name, opts] of [['desktop', DESKTOP], ['laptop', LAPTOP], ['phone', PHONE]]) {
  const touch = !!opts.hasTouch;
  test(`${name}: a numbered pin zooms in a little and lists every episode of its places at once; nothing moves`, { skip }, async () => {
    for (const lang of ['en', 'zh']) {
      const { page, ctx, errors } = await open(opts, 'lang=' + lang + '&theme=light');
      const c = await page.evaluate(() => { const st = window.__vlogs.map.state(), b = document.querySelector('#map').getBoundingClientRect(); const c = st.clusters.filter(c => c.keys.length > 1).sort((a, b) => b.n - a.n)[0]; return { x: b.x + c.x, y: b.y + c.y, keys: c.keys, n: c.n, k: st.k }; });
      const before = await layout(page);
      if (touch) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y);
      await page.waitForTimeout(150);
      const got = await page.evaluate(() => ({ open: !document.querySelector('#card').hidden, rows: [...document.querySelectorAll('#card .ceps li .ep')].map(a => a.dataset.video), marked: [...document.querySelectorAll('#list .row.on')].map(r => r.dataset.video), k: window.__vlogs.map.state().k, title: document.querySelector('#card .cnn').textContent }));
      const want = EPISODES.filter(e => US_REGIONS[e.r] && e.at.some(k => c.keys.includes(k))).map(e => e.id);
      assert.ok(got.open, lang + ': no card');
      assert.deepEqual(got.rows, want, lang + ': the card lists the episodes of the pin, newest first');
      assert.deepEqual(got.marked.sort(), want.slice().sort(), lang + ': the list marks the same episodes');
      // titled by the state, else the region, of its places (never "16 places"), and a pin never mixes two regions
      assert.equal(got.title, await page.evaluate(keys => window.__vlogs.groupTitle(keys), c.keys));
      assert.ok(!/places|个地方/.test(got.title), got.title);
      assert.equal(new Set(c.keys.map(k => EPISODES.find(e => e.at.includes(k)).r)).size, 1, lang + ': a numbered pin mixes regions');
      assert.ok(got.k > c.k * 1.1 && got.k <= c.k * 4.01, lang + ': zoom ' + (got.k / c.k).toFixed(2) + 'x');
      assert.deepEqual((await layout(page)).boxes, before.boxes, lang + ': the page moved');
      // a name under the title opens that place
      await page.click('#card .gp .pl');
      assert.ok(await page.evaluate(() => !!window.__vlogs.S.sel));
      await page.click('#card .x'); await page.waitForTimeout(80);
      assert.deepEqual((await layout(page)).boxes, before.boxes, lang + ': the page moved when the card closed');
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
}

/* ---------- the top bar: the same as the other maps (review #7), and links to them (#17) ---------- */
test('top bar: the site nav (light/dark and the language in it), then About · Feedback (from 900 px) · Copy link, in that order, on every width; nothing cut off or moved by "Copied"', { skip }, async () => {
  const CIRCLE = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
  for (const opts of [DESKTOP, LAPTOP, PHONE, CIRCLE]) for (const lang of ['en', 'zh']) {
    const { page, ctx } = await open(opts, 'lang=' + lang + '&theme=light');
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => { });
    const bar = () => page.evaluate(() => [...document.querySelectorAll('#top > a, #top > button')].filter(e => !e.hidden && e.getClientRects().length).map(e => { const b = e.getBoundingClientRect(); return { id: e.id, text: e.innerText.trim(), x: Math.round(b.x), w: Math.round(b.width), cut: e.scrollWidth > e.clientWidth + 1 && e.id === 'home' && getComputedStyle(e).display === 'block' }; }));
    const b0 = await bar();
    const wide = opts.viewport.width >= 900;
    assert.deepEqual(b0.map(b => b.id), ['aboutb'].concat(wide ? ['fbb'] : [], ['share']));
    assert.deepEqual(b0.map(b => b.text), (lang === 'zh' ? ['说明'].concat(wide ? ['反馈'] : [], ['复制链接']) : ['About'].concat(wide ? ['Feedback'] : [], ['Copy link'])));
    assert.deepEqual(b0.filter(b => b.cut).map(b => b.id), [], 'cut off');
    assert.ok(b0.every(b => b.x >= 0 && b.x + b.w <= opts.viewport.width), 'off the screen');
    assert.equal(await page.evaluate(() => document.querySelector('.snav [data-theme-toggle]').getAttribute('aria-label')), lang === 'zh' ? '现在是浅色，换成深色' : 'Theme: light. Switch to dark');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.snav [data-lang-set]')].map(b => b.getAttribute('aria-pressed'))), lang === 'zh' ? ['false', 'true'] : ['true', 'false']);
    // the nav ends above the map's own row, which ends above the head
    const [nav, top] = await page.evaluate(() => ['.snav', '#aboutb'].map(s => document.querySelector(s).getBoundingClientRect()).map(r => [r.top, r.bottom]));
    assert.ok(nav[1] <= top[0], 'the nav covers About');
    await page.click('#share'); await page.waitForTimeout(120);
    assert.ok(await page.evaluate(() => document.querySelector('#share').classList.contains('done')), 'no "Copied"');
    assert.deepEqual((await bar()).map(b => [b.x, b.w]), b0.map(b => [b.x, b.w]), 'the bar moved when it said Copied');
    await ctx.close();
  }
});
test('Copy link: the address of what is on screen (map, region, place, language), marked as shared, without the theme', { skip }, async () => {
  const { page, ctx } = await open(DESKTOP, 'lang=en&theme=dark');
  await page.evaluate(() => { window.__vlogs.setView('world'); window.__vlogs.setRegion(13); window.__vlogs.openStop('mexico-city', {}); });
  const u = new URL(await page.evaluate(() => window.__vlogs.shareUrl()));
  assert.equal(u.pathname, '/vlogs/');
  assert.equal(u.searchParams.get('v'), 'world'); assert.equal(u.searchParams.get('r'), '13'); assert.equal(u.searchParams.get('sel'), 'mexico-city');
  assert.equal(u.searchParams.get('lang'), 'en'); assert.equal(u.searchParams.get('utm_source'), 'share');
  for (const k of ['theme', 'still']) assert.equal(u.searchParams.get(k), null, k);
  assert.equal(u.hash, '');
  // the address opens the same view
  const o = await open(DESKTOP, u.search.slice(1));
  assert.deepEqual(await o.page.evaluate(() => [window.__vlogs.S.view, window.__vlogs.S.region, window.__vlogs.S.sel, !document.querySelector('#card').hidden]), ['world', 13, 'mexico-city', true]);
  await o.ctx.close(); await ctx.close();
});
test('light / dark is kept under the same key as /trip/ and the rest of the site ("theme")', { skip }, async () => {
  const { page, ctx } = await open(DESKTOP, 'lang=en', () => { try { localStorage.setItem('theme', 'dark'); } catch (e) { } });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.click('.snav [data-theme-toggle]');
  assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('theme')]), ['light', 'light']);
  await ctx.close();
});
test('the language is the site nav\'s: EN / 中文 there turns the map, kept under the key of every page (demo.lang)', { skip }, async () => {
  const { page, ctx } = await open(DESKTOP, 'lang=en');
  assert.equal(await page.textContent('#aboutb'), 'About');
  await page.click('.snav [data-lang-set="zh"]'); await page.waitForTimeout(80);
  assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, window.__vlogs.S.lang, localStorage.getItem('demo.lang'), new URLSearchParams(location.search).get('lang'), document.querySelector('.snav [data-lang-set="zh"]').getAttribute('aria-pressed')]), ['zh-Hans', 'zh', 'zh', 'zh', 'true']);
  assert.equal(await page.textContent('#aboutb'), '说明');
  await ctx.close();
  // a choice made on another page of the site opens the map in that language
  const o = await open(DESKTOP, 'v=us', () => { try { localStorage.setItem('demo.lang', 'zh'); } catch (e) { } });
  assert.equal(await o.page.evaluate(() => window.__vlogs.S.lang), 'zh');
  await o.ctx.close();
});
test('the footer and About link the other two maps, in the language shown', { skip }, async () => {
  for (const [lang, want] of [['en', ["Where we've been", 'Visa map']], ['zh', ['我们去过的地方', '护照地图']]]) {
    const { page, ctx } = await open(PHONE, 'lang=' + lang);
    const links = sel => page.evaluate(sel => [...document.querySelectorAll(sel)].map(a => [a.getAttribute('href'), a.textContent]), sel);
    assert.deepEqual(await links('#more a'), [['/trip/', want[0]], ['/demo/visa/', want[1]]]);
    await page.click('#aboutb'); await page.waitForTimeout(80);
    assert.deepEqual(await links('#about .more a'), [['/trip/', want[0]], ['/demo/visa/', want[1]]]);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelector('#about').open), false);
    await ctx.close();
  }
});

/* ---------- round 2 of the review (2026-12-06) ---------- */
const REGIONS_CHINA = REGIONS.findIndex(r => r.en === 'China');
test('phone: the head stays short, US / World sit on the map, and a card shows about three episodes without the page moving', { skip }, async () => {
  for (const lang of ['en', 'zh']) {
    const { page, ctx, errors } = await open(PHONE, 'lang=' + lang + '&theme=light');
    const m = await page.evaluate(() => ({ head: document.querySelector('#head').getBoundingClientRect().height, tabsIn: document.querySelector('#tabs').parentNode.id, num: document.querySelector('#num').textContent }));
    assert.ok(m.head <= 150, 'head ' + m.head);
    assert.equal(m.tabsIn, 'stage');
    assert.equal(m.num, String(VLOGS.length));
    await ctx.close();
    // a card shows whole episodes without the page moving: three on a 390x844 phone, two on a 375x667 one
    for (const [opts, want] of [[PHONE, 3], [NARROW, 2]]) for (const key of ['nyc', 'sarasota', 'honolulu']) {
      const { page, ctx, errors } = await open(opts, 'lang=' + lang + '&theme=light');
      const before = await layout(page);
      await tapPlace(page, true, key);
      const seen = await page.evaluate(() => { const c = document.querySelector('#card').getBoundingClientRect(); return [...document.querySelectorAll('#card .ceps li')].filter(li => li.getBoundingClientRect().bottom <= c.bottom + 1).length; });
      const all = await page.evaluate(() => document.querySelectorAll('#card .ceps li').length);
      assert.ok(seen >= Math.min(want, all), `${lang} ${opts.viewport.height} ${key}: the card shows ${seen} whole episodes of ${all}`);
      assert.equal(await page.evaluate(() => document.querySelectorAll('#card .watch').length), 0);
      assert.deepEqual((await layout(page)).boxes, before.boxes, lang + ': the page moved');
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  }
});
test('closing a card brings the whole map back; the chosen pin is marked', { skip }, async () => {
  const { page, ctx } = await open(DESKTOP, 'lang=en&theme=light');
  const k0 = await page.evaluate(() => window.__vlogs.map.state().k);
  await tapPlace(page, false, 'santa-fe');
  assert.ok(await page.evaluate(k0 => window.__vlogs.map.state().k > k0 * 1.05, k0), 'the map did not zoom in');
  await page.click('#card .x'); await page.waitForTimeout(100);
  assert.ok(await page.evaluate(k0 => Math.abs(window.__vlogs.map.state().k - k0) < 1e-6, k0), 'the map did not go back to the whole of it');
  await ctx.close();
});
test('the country line opens the country: China on the world map, then the US map again', { skip }, async () => {
  const { page, ctx } = await open(DESKTOP, 'lang=en&theme=light');
  const parts = await page.evaluate(() => [...document.querySelectorAll('#split .cty')].map(b => b.textContent));
  // the country of an episode's first place, counted and ordered as the page does (most first)
  const NAME = { USA: 'US', CHN: 'China', MEX: 'Mexico', GTM: 'Guatemala', BLZ: 'Belize' };
  const cty = e => { const c = STOPS[e.at[0]].in; return /^US-|^PRI$|^VIR$/.test(c) ? 'USA' : /^CN-/.test(c) ? 'CHN' : c; };
  const n = VLOGS.reduce((m, e) => (m[cty(e)] = (m[cty(e)] || 0) + 1, m), {});
  assert.deepEqual(parts, Object.entries(n).sort((a, b) => b[1] - a[1]).map(([c, k]) => `${NAME[c] || c} ${k}`).concat(`Explainer ${EPISODES.length - VLOGS.length}`));
  await page.click('#split .cty >> text=China'); await page.waitForTimeout(150);
  assert.deepEqual(await page.evaluate(() => [window.__vlogs.S.view, window.__vlogs.S.region]), ['world', REGIONS_CHINA]);
  await page.click('#split .cty >> text=US'); await page.waitForTimeout(150);
  assert.deepEqual(await page.evaluate(() => [window.__vlogs.S.view, window.__vlogs.S.region]), ['us', -1]);
  await ctx.close();
});
// An explainer is not a travel vlog: found on the map, in the list and from the line under the count, marked as what it is,
// never counted, and its country is not one "filmed in".
test('an explainer is marked, opens its own video, and is not counted as a travel vlog', { skip }, async () => {
  const x = EPISODES.find(e => e.kind === 'explainer'); assert.ok(x);
  for (const opts of [DESKTOP, PHONE]) for (const [lang, tag, sub] of [['zh', '讲解', /不是旅行 vlog/], ['en', 'Explainer', /not a travel vlog/]]) {
    const { page, ctx, errors } = await open(opts, `lang=${lang}&theme=light`);
    assert.equal(await page.evaluate(() => document.querySelector('#num').textContent), String(VLOGS.length));
    await page.click(`#split .cty >> text=${tag}`); await page.waitForTimeout(150);
    const got = await page.evaluate(() => ({ view: window.__vlogs.S.view, sub: document.querySelector('#sub').textContent, tinted: window.__vlogs.scenes.world.feats.filter(f => f.on).length,
      rows: [...document.querySelectorAll('#list .ep')].map(a => [a.href, a.querySelector('.mt').textContent.split(' · ')[0], a.querySelector('img').src]) }));
    assert.deepEqual(got.rows, EPISODES.filter(e => e.r === x.r).map(e => ['https://www.youtube.com/watch?v=' + e.id, e.kind ? tag : got.rows.find(r => r[0].endsWith(e.id))[1], `https://i.ytimg.com/vi/${e.id}/mqdefault.jpg`]));
    assert.equal(got.view, 'world');
    if (VLOGS.every(e => e.r !== x.r)) { assert.match(got.sub, sub); assert.equal(got.tinted, 0); }
    await tapPlace(page, !!opts.hasTouch, x.at[0]);
    assert.ok((await page.evaluate(() => document.querySelector('#card .mt').textContent)).startsWith(tag + ' · '));
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});
// Muse 2026-12-14: China chosen, Shanghai and Hangzhou were one pin "5" and had no names. Zoomed in to a country (or a state),
// every place has its own pin and its name beside it, in the page's language, on one line, over no pin and inside the map.
test('China: Shanghai and Hangzhou each have their own pin and their name, on desktop and phone, in both languages', { skip }, async () => {
  for (const [opts, w] of [[DESKTOP, 1440], [PHONE, 390]]) for (const lang of ['en', 'zh']) for (const theme of ['light', 'dark']) {
    const { page, ctx, errors } = await open(opts, `lang=${lang}&theme=${theme}`);
    if (w > 600) await page.click('#split .cty >> text=' + (lang === 'zh' ? '中国' : 'China'));
    else await page.evaluate(i => window.__vlogs.setRegion(i), REGIONS_CHINA);
    await page.waitForTimeout(900);
    const st = await page.evaluate(() => window.__vlogs.map.state());
    const where = `${w} ${lang} ${theme}`;
    for (const key of ['shanghai', 'hangzhou']) {
      const c = st.clusters.filter(c => c.keys.includes(key));
      assert.equal(c.length, 1, where + ': ' + key + ' is on the map');
      assert.deepEqual(c[0].keys, [key], where + ': ' + key + ' shares its pin with ' + c[0].keys.join(', '));
      const l = st.labels.find(l => l.key === key);
      assert.ok(l, where + ': no name beside ' + key);
      assert.equal(l.name, STOPS[key][lang], where);
      assert.ok(l.x >= 0 && l.y >= 0 && l.x + l.w <= st.cw && l.y + l.h <= st.ch, where + ': the name of ' + key + ' is cut off');
      for (const p of st.clusters) assert.ok(!(p.x + p.r > l.x && p.x - p.r < l.x + l.w && p.y + p.r > l.y && p.y - p.r < l.y + l.h), where + ': the name of ' + key + ' covers a pin');
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});
