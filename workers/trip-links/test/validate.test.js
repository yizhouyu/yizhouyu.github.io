// What the Worker accepts and refuses, without the network or the database.
import { describe, it, expect } from 'vitest';
import { checkMap, imageProblem, nameProblem, MAX_IMAGE } from '../src/validate.js';
import { preview, counts } from '../src/text.js';
import { newId, newToken, sha256, sameHash, ID_PATTERN } from '../src/ids.js';
import { STATE, png } from './helpers.js';

const ok = (state, view = 'world', lang = 'en') => checkMap({ state, view, lang });

describe('checkMap', () => {
  it('accepts a map made by the page and returns the same clean copy', () => {
    const r = ok(STATE);
    expect(r.ok).toBe(true);
    expect(r.state).toBe(STATE);
    expect(r.map.marks.size).toBe(3);
  });
  it('re-encodes: trailing empty places and parts are dropped', () => {
    expect(ok('m=1.AAAAAAAAAAAAAMAAA..').state).toBe('m=1.AAAAAAAAAAAAAM');
  });
  it('one person: p=1, and no second name', () => {
    const r = ok('m=1.AAAAAAAAAAAAAM&p=1&a=Ann');
    expect(r.ok).toBe(true);
    expect(r.map.duo).toBe(false);
  });
  it('refuses anything not in the shape of the long link', () => {
    for (const s of ['', 'x', 'm=2.AAAB', 'm=1.AA!B', 'm=1.A.B.C.D', 'm=1.AAAM&q=1', 'm=1.AAAM&p=2', 'm=1.AAAM&a=1&a=2', 'm=1.' + 'A'.repeat(90) + 'B', null, 42]) {
      expect(ok(s).ok, String(s)).toBe(false);
    }
  });
  it('refuses an empty map', () => {
    expect(ok('m=1').error).toMatch(/empty/);
    expect(ok('m=1.AAAA&a=Ann').error).toMatch(/empty/);
  });
  it('refuses an unknown view or language', () => {
    expect(ok(STATE, 'mars').ok).toBe(false);
    expect(ok(STATE, 'world', 'fr').ok).toBe(false);
  });
  it('refuses names with control characters, markup, web addresses, or too long', () => {
    for (const name of ['A%0AB', 'A%E2%80%AEB', '%3Cb%3E', 'evil.com', 'www.x', 'http%3A%2F%2Fx', 'Abcdefghijklm']) {
      expect(ok(`m=1.AAAAAAAAAAAAAM&a=${name}`).ok, name).toBe(false);
    }
  });
  it('accepts ordinary names in any script', () => {
    for (const name of ['小明', 'José', 'Mr. Li', 'Ann-Marie', '🐼']) {
      expect(ok(`m=1.AAAAAAAAAAAAAM&a=${encodeURIComponent(name)}`).ok, name).toBe(true);
    }
  });
  it('nameProblem leaves empty names alone', () => {
    expect(nameProblem(null)).toBe(null);
    expect(nameProblem('')).toBe(null);
  });
});

describe('imageProblem', () => {
  it('accepts a complete PNG of 1200 x 630', () => expect(imageProblem(png())).toBe(null));
  it('refuses other sizes, other formats, truncated or too large files', () => {
    expect(imageProblem(png(1200, 631))).toMatch(/1200/);
    expect(imageProblem(png(630, 1200))).toMatch(/1200/);
    const jpeg = png(); jpeg[0] = 0xff; expect(imageProblem(jpeg)).toMatch(/PNG/);
    expect(imageProblem(png().subarray(0, 40))).toMatch(/small/);
    const cut = png(1200, 630, 20); cut[cut.length - 1] = 0; expect(imageProblem(cut)).toMatch(/incomplete/);
    expect(imageProblem(png(1200, 630, MAX_IMAGE))).toMatch(/large/);
    expect(imageProblem(null)).toBeTruthy();
  });
});

describe('preview words', () => {
  const map = (duo, a, b, ids) => ({ duo, a, b, marks: new Map(ids.map(id => [id, 1])) });
  it('two names, one name, none (two people)', () => {
    expect(preview(map(true, 'Ann', 'Bo', ['CHN', 'FRA']), 'world', 'en').title).toBe("Ann & Bo's travel map · 2 countries & territories");
    expect(preview(map(true, 'Ann', 'Bo', ['CHN', 'FRA']), 'world', 'zh').title).toBe('Ann 和 Bo 去过的地方 · 2 个国家和地区');
    expect(preview(map(true, '', 'Bo', ['CHN']), 'world', 'en').title).toBe("Bo's travel map for two · 1 country or territory");
    expect(preview(map(true, '', '', ['CHN']), 'world', 'en').title).toBe('A travel map for two · 1 country or territory');
    expect(preview(map(true, '', '', ['CHN']), 'world', 'zh').title).toBe('两个人的旅行地图 · 1 个国家和地区');
  });
  it('one person', () => {
    expect(preview(map(false, 'Ann', '', ['CHN']), 'world', 'en').title).toBe("Ann's travel map · 1 country or territory");
    expect(preview(map(false, 'Ann', '', ['CHN']), 'world', 'zh').title).toBe('Ann 去过的地方 · 1 个国家和地区');
    expect(preview(map(false, '', '', ['CHN']), 'world', 'en').title).toBe('A travel map · 1 country or territory');
    expect(preview(map(false, '', '', ['CHN']), 'world', 'zh').title).toBe('一张旅行地图 · 1 个国家和地区');
  });
  it('counts US states as the page does (no DC, no territories) and lists every map in the description', () => {
    const m = map(true, '', '', ['US-CA', 'US-NY', 'US-DC', 'PRI', 'USA', 'CN-SH']);
    expect(counts(m.marks)).toEqual({ world: 1, us: 2, cn: 1 });
    expect(preview(m, 'us', 'en').title).toBe('A travel map for two · 2 US states');
    expect(preview(m, 'us', 'en').description).toBe('2 US states · 1 country or territory · 1 Chinese province. Open the map, or make one of your own.');
    expect(preview(m, 'cn', 'zh').description).toBe('1 个中国省级行政区 · 1 个国家和地区 · 2 个美国州。点开看地图，或者做一张你自己的。');
  });
  it('a map whose marks count nowhere still reads well', () => {
    expect(preview(map(true, '', '', ['US-DC']), 'us', 'en').description).toBe('Open the map, or make one of your own.');
  });
});

describe('ids and tokens', () => {
  it('ids are 8 base62 characters and differ', () => {
    const ids = new Set(Array.from({ length: 200 }, newId));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(ID_PATTERN);
  });
  it('tokens are 43 base64url characters', () => expect(newToken()).toMatch(/^[A-Za-z0-9_-]{43}$/));
  it('hashes compare', async () => {
    const h = await sha256('x');
    expect(h).toHaveLength(64);
    expect(sameHash(h, await sha256('x'))).toBe(true);
    expect(sameHash(h, await sha256('y'))).toBe(false);
    expect(sameHash(h, null)).toBe(false);
  });
});
