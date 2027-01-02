// Checks for the "Feedback / 反馈" dialog (/assets/feedback.js) on the home page, /vlogs/, /demo/visa/ and /trip/.
//   npm i --no-save playwright-core    (once; it drives the Chrome that is installed)
//   node --test tests/feedback.test.mjs
// The Worker is not called: /api/feedback is answered inside the browser, and Turnstile is skipped (window.__fbTest).
// The Worker has its own tests (workers/site-feedback: npm test); the setting behind /trip/ is also tested in scratch-map.
// /demo/visa/ is served from its source folder when it exists (VISA_SRC, default below), else from demo/visa/ here.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const VISA_SRC = process.env.VISA_SRC || join(homedir(), 'Desktop/main/demos/visa/site');
const visaRoot = await stat(join(VISA_SRC, 'index.html')).then(() => VISA_SRC, () => join(ROOT, 'demo/visa'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  let base = ROOT;
  if (p.startsWith('/demo/visa/')) { base = visaRoot; p = p.slice('/demo/visa'.length); }
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(base, p));
  if (!file.startsWith(normalize(base))) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(file); res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

let chromium = null, browser = null;
try { ({ chromium } = await import('playwright-core')); } catch (e) { }
if (chromium) { try { browser = await chromium.launch({ channel: 'chrome', downloadsPath: `/tmp/homepage-test-dl-${process.pid}` }); } catch (e) { try { browser = await chromium.launch({ downloadsPath: `/tmp/homepage-test-dl-${process.pid}` }); } catch (e2) { } } }
const skip = browser ? false : 'playwright-core or Chrome is not available';
test.after(async () => { if (browser) await browser.close(); server.close(); });

const CJK = /[㐀-鿿　-〿＀-￯]/;
const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

// a page with the feedback endpoint answered in the browser; `answer` is what the Worker would say
async function open(opts, path, answer = { status: 201, body: { ok: true } }) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), sent = [], errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => { window.__fbTest = { token: 'test-token' }; });
  await ctx.route('**/api/feedback', async r => { sent.push(JSON.parse(r.request().postData())); await r.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) }); });
  await ctx.route(/challenges\.cloudflare\.com|goatcounter|googletagmanager|cloudflareinsights|fonts\.g/, r => r.abort());
  await page.goto(ORIGIN + path);
  return { ctx, page, sent, errors, answer };
}
const dialogText = page => page.evaluate(() => { const d = document.querySelector('dialog.fb[open]'); return d ? d.innerText : null; });
// positions of everything that must not move when the dialog opens and closes
const layout = (page, sels) => page.evaluate(s => s.map(q => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [q, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }).concat([scrollX, scrollY].join(',')), sels);

test('home: the footer button opens the dialog, checks the message, sends only the listed fields and thanks', { skip }, async () => {
  const { ctx, page, sent, errors } = await open(DESKTOP, '/');
  // to the bottom, instantly (the page scrolls smoothly), so the click itself does not scroll
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.documentElement.scrollHeight); }); await page.waitForTimeout(400);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(100);
  const before = await layout(page, ['.nav', '.page', '.foot', '.foot .fbk']);
  await page.click('.foot .fbk');
  await page.waitForSelector('dialog.fb[open]');
  assert.deepEqual(await layout(page, ['.nav', '.page', '.foot', '.foot .fbk']), before, 'opening the dialog moves nothing');
  const txt = await dialogText(page);
  assert.equal(await page.textContent('dialog.fb h2'), 'Feedback');
  assert.ok(!CJK.test(txt), 'English dialog, no Chinese: ' + txt);
  assert.match(txt, /Sent with it: Home page · English · computer · page version/);
  await page.click('dialog.fb .go');
  assert.equal(await page.textContent('dialog.fb .msg'), 'Please write a little more.');
  assert.equal(sent.length, 0);
  await page.fill('dialog.fb textarea', 'Hello from a test.');
  assert.equal(await page.textContent('dialog.fb .msg'), '', 'the error goes away once the message is written');
  await page.fill('dialog.fb input[type=email]', 'a@example.com');
  await page.click('dialog.fb .go');
  await page.waitForSelector('dialog.fb .done');
  assert.equal(sent.length, 1);
  const b = sent[0];
  assert.deepEqual(Object.keys(b).sort(), ['device', 'email', 'hp', 'kind', 'lang', 'message', 'page', 't', 'token', 'ver', 'view']);
  assert.equal(b.kind, 'general'); assert.equal(b.page, 'home'); assert.equal(b.lang, 'en'); assert.equal(b.view, null);
  assert.match(b.ver, /^[0-9a-f]{8}$/); assert.equal(b.device, 'desktop'); assert.equal(b.hp, ''); assert.equal(b.token, 'test-token');
  assert.equal(b.message, 'Hello from a test.'); assert.equal(b.email, 'a@example.com'); assert.ok(b.t > 0);
  assert.equal(await page.textContent('dialog.fb .done p'), 'Thanks, received.');
  await page.click('dialog.fb .done .go');
  await page.waitForFunction(() => !document.querySelector('dialog.fb'), null, { timeout: 2000 }); // after thanks the dialog is gone; the next one starts empty
  assert.deepEqual(await layout(page, ['.nav', '.page', '.foot', '.foot .fbk']), before, 'closing moves nothing');
  assert.deepEqual(errors, []); await ctx.close();
});

test('vlogs: Feedback in the top bar from 900 px, in About on phones; English all English, Chinese all Chinese; the map goes with it, never the address', { skip }, async () => {
  for (const lang of ['en', 'zh']) {
    const { ctx, page, sent, errors } = await open(DESKTOP, `/vlogs/?lang=${lang}&v=world`);
    await page.waitForFunction(() => document.querySelector('#fbb').textContent);
    const bar = await page.evaluate(() => [...document.querySelectorAll('#top > a, #top > button')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.id));
    assert.deepEqual(bar, ['aboutb', 'fbb', 'share']); // light / dark and the language are in the site nav
    assert.equal(await page.textContent('#fbb'), lang === 'en' ? 'Feedback' : '反馈');
    const sizes = await page.evaluate(() => ['#aboutb', '#fbb'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.height), getComputedStyle(document.querySelector(s)).fontSize]; }));
    assert.deepEqual(sizes[0], sizes[1], 'Feedback is sized like About');
    const sels = ['.snav', '#top', '#aboutb', '#fbb', '#share', '#stage', '#side', '#head'];
    const before = await layout(page, sels);
    await page.click('#fbb'); await page.waitForSelector('dialog.fb[open]');
    assert.deepEqual(await layout(page, sels), before, 'opening moves nothing');
    const txt = await dialogText(page);
    if (lang === 'en') assert.ok(!CJK.test(txt), txt);
    else assert.ok(!/[A-Za-z]{2,}/.test(txt), 'Chinese dialog has no English words: ' + txt);
    // a failed send keeps the text and says why
    await page.fill('dialog.fb textarea', lang === 'en' ? 'Pin in the wrong place' : '这个点的位置不对');
    await ctx.unroute('**/api/feedback');
    await ctx.route('**/api/feedback', r => { sent.push(JSON.parse(r.request().postData())); r.fulfill({ status: 429, contentType: 'application/json', body: '{"ok":false,"error":"limit"}' }); });
    await page.click('dialog.fb .go');
    await page.waitForFunction(() => document.querySelector('dialog.fb .msg').textContent);
    assert.equal(await page.textContent('dialog.fb .msg'), lang === 'en' ? 'Too many messages from here today. Please try again later.' : '这里今天发得太多了，请晚点再试。');
    assert.equal(await page.inputValue('dialog.fb textarea'), lang === 'en' ? 'Pin in the wrong place' : '这个点的位置不对');
    const b = sent.at(-1);
    assert.equal(b.page, 'vlogs'); assert.equal(b.lang, lang); assert.equal(b.view.map, 'world');
    assert.ok(!JSON.stringify(b.view).includes('#'));
    // Escape closes; the text is still there next time
    await page.keyboard.press('Escape');
    assert.deepEqual(await layout(page, sels), before, 'closing moves nothing');
    await page.click('#fbb');
    assert.equal(await page.inputValue('dialog.fb[open] textarea'), lang === 'en' ? 'Pin in the wrong place' : '这个点的位置不对');
    assert.deepEqual(errors, []); await ctx.close();
  }
  const { ctx, page, errors } = await open(PHONE, '/vlogs/?lang=en');
  await page.waitForFunction(() => document.querySelector('#fbb').textContent);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#fbb')).display), 'none', 'no Feedback in the phone bar');
  await page.click('#aboutb');
  assert.equal(await page.textContent('#about .fbl'), 'Something wrong or missing? Feedback');
  await page.click('#about .fbl button'); await page.waitForSelector('dialog.fb[open]');
  assert.equal(await page.evaluate(() => document.querySelector('#about').open), false);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll on a phone');
  const box = await page.evaluate(() => { const r = document.querySelector('dialog.fb').getBoundingClientRect(); return [r.left, r.right, innerWidth]; });
  assert.ok(box[0] >= 15 && box[1] <= box[2] - 15, 'the dialog keeps a 16 px gutter: ' + box);
  assert.deepEqual(errors, []); await ctx.close();
});

test('visa: "This rule changed?" sends the passport, the place and what the card says; checks days and the source; offers GitHub', { skip }, async () => {
  for (const lang of ['en', 'zh']) {
    const { ctx, page, sent, errors } = await open(DESKTOP, `/demo/visa/?lang=${lang}&sel=MEX`);
    await page.waitForSelector('#detail .report button');
    assert.equal(await page.textContent('#detail .report button'), lang === 'en' ? 'This rule changed?' : '这条规则变了？');
    const sels = ['#top', '#stage', '#side', '#detail', '#aboutb', '#fbb'];
    const before = await layout(page, sels);
    await page.click('#detail .report button'); await page.waitForSelector('dialog.fb[open]');
    assert.deepEqual(await layout(page, sels), before, 'opening moves nothing');
    const txt = await dialogText(page);
    if (lang === 'en') { assert.ok(!CJK.test(txt), txt); assert.match(txt, /Chinese passport \+ US green card.* → Mexico/); assert.match(txt, /This page says: /); }
    else assert.ok(!/[A-Za-z]{2,}/.test(txt.replace(/GitHub|issue|https/g, '')), 'Chinese dialog: ' + txt);
    assert.equal(await page.getAttribute('dialog.fb .gh', 'href').then(h => new URL(h).pathname), '/yizhouyu/yizhouyu.github.io/issues/new');
    await page.click('dialog.fb .go');
    assert.equal(await page.textContent('dialog.fb .msg'), lang === 'en' ? 'Choose what it is now, or write a few words.' : '选一下现在的情况，或者写几个字。');
    await page.check('dialog.fb input[value=visa]');
    await page.fill('dialog.fb input[type=number]', '0');
    await page.click('dialog.fb .go');
    assert.equal(await page.textContent('dialog.fb .msg'), lang === 'en' ? 'Days must be a whole number from 1.' : '天数要是从 1 开始的整数。');
    await page.fill('dialog.fb input[type=number]', '30');
    await page.fill('dialog.fb input[type=url]', 'http://gob.mx');
    await page.click('dialog.fb .go');
    assert.equal(await page.textContent('dialog.fb .msg'), lang === 'en' ? 'The source must be a link starting with https://' : '来源要是 https:// 开头的链接。');
    await page.fill('dialog.fb input[type=url]', 'https://www.gob.mx/sre');
    await page.fill('dialog.fb input[autocomplete=nickname]', 'Lin');
    await page.click('dialog.fb .go'); await page.waitForSelector('dialog.fb .done');
    assert.equal(sent.length, 1);
    const b = sent[0];
    assert.equal(b.kind, 'visa_rule'); assert.equal(b.page, 'visa'); assert.equal(b.lang, lang);
    assert.deepEqual(b.view, { identity: 'gc', years: 0, region: 'all', place: 'MEX' });
    assert.equal(b.rule.identity, 'gc'); assert.equal(b.rule.years, 0); assert.equal(b.rule.country, 'MEX');
    assert.ok(['free', 'voa', 'eta', 'visa', 'no', 'home'].includes(b.rule.shown.s)); assert.match(b.rule.shown.chk, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(b.rule.claimed, { s: 'visa', d: 30 }); assert.equal(b.rule.source, 'https://www.gob.mx/sre'); assert.equal(b.rule.credit, 'Lin');
    assert.equal(await page.textContent('dialog.fb .done p'), lang === 'en' ? 'Thanks. I will check it against an official source before changing the map.' : '谢谢。我会先对照官方来源核实，再改地图。');
    // the general dialog from About, same page
    await page.click('dialog.fb .done .go');
    await page.click('#aboutb'); await page.click('#about .fbl button'); await page.waitForSelector('dialog.fb[open]');
    assert.equal(await page.evaluate(() => !!document.querySelector('dialog.fb[open] .ctx')), false, 'from About it is the general dialog');
    // the thanks line: none without names (no placeholder); names the owner approved, as plain text
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => { document.querySelector('#aboutb').click(); const t = document.querySelector('#about').innerText; document.querySelector('#about').close(); return /Thanks to the readers|感谢报告/.test(t); }), false);
    const line = await page.evaluate(() => { window.__visa.data.meta.thanks = ['Lin', '<b>Bo</b>']; document.querySelector('#aboutb').click(); const p = [...document.querySelectorAll('#about p')].find(x => /Thanks to the readers|感谢报告/.test(x.textContent)); const r = p && [p.textContent, p.querySelectorAll('b').length]; document.querySelector('#about').close(); delete window.__visa.data.meta.thanks; return r; });
    assert.deepEqual(line, [lang === 'en' ? 'Thanks to the readers who reported a change: Lin, <b>Bo</b>.' : '感谢报告规则变化的读者：Lin、<b>Bo</b>。', 0]);
    assert.deepEqual(errors, []); await ctx.close();
  }
});

test('trip: Feedback in the top bar from 900 px and in About; own map sends the map and place, make mode sends no names and no # part', { skip }, async () => {
  for (const lang of ['en', 'zh']) {
    const { ctx, page, sent, errors } = await open(DESKTOP, `/trip/?still=1&lang=${lang}&v=us&sel=US-CA`);
    await page.waitForFunction(() => window.__been && document.querySelector('#fbb').textContent);
    const bar = await page.evaluate(() => [...document.querySelectorAll('#top > a, #top > button')].filter(e => !e.hidden && e.getBoundingClientRect().width > 0).map(e => e.id));
    assert.deepEqual(bar.slice(0, 4), ['home', 'aboutb', 'fbb', 'share']);
    const sels = ['#top', '#aboutb', '#share', '#stage'];
    const before = await layout(page, sels);
    await page.click('#fbb'); await page.waitForSelector('dialog.fb[open]');
    assert.deepEqual(await layout(page, sels), before, 'opening moves nothing');
    const txt = await dialogText(page);
    if (lang === 'en') assert.ok(!CJK.test(txt) && txt.includes("Where we've been · US · California"), txt);
    else assert.ok(!/[A-Za-z]{2,}/.test(txt) && txt.includes('我们去过的地方 · 美国 · 加利福尼亚'), txt);
    await page.fill('dialog.fb textarea', 'trip test'); await page.click('dialog.fb .go'); await page.waitForSelector('dialog.fb .done');
    assert.equal(sent[0].page, 'trip'); assert.deepEqual(sent[0].view, { map: 'us', mode: 'own', place: 'US-CA' });
    await page.click('dialog.fb .done .go');
    await page.click('#aboutb');
    assert.equal(await page.textContent('#about .fbl'), lang === 'en' ? 'Something wrong or missing? Feedback' : '哪里不对或缺了什么？反馈');
    assert.deepEqual(errors, []); await ctx.close();
  }
  const { ctx, page, sent, errors } = await open(DESKTOP, '/trip/?still=1&lang=en#make');
  await page.waitForFunction(() => window.__been && document.querySelector('#fbb').textContent);
  await page.click('#fbb'); await page.waitForSelector('dialog.fb[open]');
  await page.fill('dialog.fb textarea', 'make mode test'); await page.click('dialog.fb .go'); await page.waitForSelector('dialog.fb .done');
  assert.equal(sent[0].page, 'trip-make'); assert.equal(sent[0].view.mode, 'make');
  assert.ok(!JSON.stringify(sent[0]).includes('#'), JSON.stringify(sent[0]));
  assert.deepEqual(errors, []); await ctx.close();
  const ph = await open(PHONE, '/trip/?still=1&lang=en');
  await ph.page.waitForFunction(() => window.__been && document.querySelector('#fbb').textContent);
  assert.equal(await ph.page.evaluate(() => getComputedStyle(document.querySelector('#fbb')).display), 'none', 'no Feedback in the phone bar');
  await ph.ctx.close();
});

test('visa in Spanish: the whole dialog in Spanish; the message goes to the Worker as lang en with the language in view.lang', { skip }, async () => {
  const { ctx, page, sent, errors } = await open(DESKTOP, '/demo/visa/?id=mx-vs&lang=es&sel=CAN');
  await page.waitForSelector('#detail .report button');
  await page.click('#detail .report button'); await page.waitForSelector('dialog.fb[open]');
  assert.equal(await page.getAttribute('dialog.fb', 'lang'), 'es');
  const txt = await dialogText(page);
  assert.ok(!CJK.test(txt), txt); assert.match(txt, /Pasaporte mexicano \+ visa de EE\. UU\. → Canadá/); assert.ok(!/\b(the|This|Send|your|page)\b/.test(txt), 'English in the Spanish dialog: ' + txt);
  await page.click('dialog.fb .go');
  assert.equal(await page.textContent('dialog.fb .msg'), 'Elige cómo es ahora o escribe unas palabras.');
  await page.check('dialog.fb input[value=visa]');
  await page.click('dialog.fb .go'); await page.waitForSelector('dialog.fb .done');
  const b = sent[0];
  assert.equal(b.lang, 'en'); assert.deepEqual(b.view, { identity: 'mx-vs', years: 0, region: 'all', place: 'CAN', lang: 'es' });
  assert.equal(b.rule.identity, 'mx-vs'); assert.equal(b.rule.country, 'CAN');
  assert.deepEqual(errors, []); await ctx.close();
});
