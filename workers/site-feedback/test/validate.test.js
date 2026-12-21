// The field checks on their own (no Worker, no database).
import { describe, it, expect } from 'vitest';
import { checkFeedback, cleanText, cleanUrl, cleanView, Invalid } from '../src/validate.js';
import { general, visa } from './helpers.js';

const code = fn => { try { fn(); } catch (e) { if (e instanceof Invalid) return e.code; throw e; } return null; };

describe('general messages', () => {
  it('keeps only the known fields', () => {
    const f = checkFeedback({ ...general(), ip: '1.2.3.4', ua: 'Mozilla', url: 'https://yizhouyu.dev/trip/#m=1.AAA' });
    expect(Object.keys(f).sort()).toEqual(['device', 'email', 'kind', 'lang', 'message', 'page', 'rule', 'ver', 'view']);
    expect(JSON.stringify(f)).not.toMatch(/1\.2\.3\.4|Mozilla|#m=/);
  });
  it('needs a message', () => {
    expect(code(() => checkFeedback(general({ message: '' })))).toBe('message');
    expect(code(() => checkFeedback(general({ message: '   \n ' })))).toBe('message');
    expect(code(() => checkFeedback(general({ message: 'x' })))).toBe('message');
  });
  it('refuses a message over 2000 characters, counting Chinese and emoji as one each', () => {
    expect(code(() => checkFeedback(general({ message: '好'.repeat(2000) })))).toBe(null);
    expect(code(() => checkFeedback(general({ message: '😀'.repeat(2000) })))).toBe(null);
    expect(code(() => checkFeedback(general({ message: 'a'.repeat(2001) })))).toBe('message');
  });
  it('checks page, language, version and device', () => {
    expect(code(() => checkFeedback(general({ page: 'admin' })))).toBe('page');
    expect(code(() => checkFeedback(general({ lang: 'fr' })))).toBe('lang');
    expect(code(() => checkFeedback(general({ ver: '<script>' })))).toBe('ver');
    expect(code(() => checkFeedback(general({ device: 'fridge' })))).toBe('device');
    expect(code(() => checkFeedback(general({ ver: '', device: '' })))).toBe(null);
  });
  it('checks the email only when one is given', () => {
    expect(checkFeedback(general({ email: '' })).email).toBe(null);
    expect(checkFeedback(general({ email: ' a.b@example.co.uk ' })).email).toBe('a.b@example.co.uk');
    for (const e of ['a@b', 'not an email', 'a@@b.com', 'a b@c.com']) expect(code(() => checkFeedback(general({ email: e })))).toBe('email');
  });
  it('refuses anything that is not an object', () => {
    for (const b of [null, [], 'x', 3]) expect(code(() => checkFeedback(b))).toBe('body');
  });
});

describe('the view', () => {
  it('takes short codes, numbers and true/false', () => {
    expect(cleanView({ map: 'us', place: 'CA', zoom: 2.5, make: true, sel: null })).toEqual({ map: 'us', place: 'CA', zoom: 2.5, make: true, sel: null });
    expect(cleanView({})).toBe(null);
  });
  it('refuses sentences, the # part, objects and too many keys', () => {
    for (const v of [{ note: 'hello, world' }, { hash: '#m=1.AA' }, { a: { b: 1 } }, { A: 'x' }, { u: 'https://x.y' }, [1],
      Object.fromEntries('abcdefghi'.split('').map(k => [k, 1]))]) expect(code(() => cleanView(v))).toBe('view');
  });
});

describe('visa reports', () => {
  it('accepts a report with only the choice', () => {
    const f = checkFeedback(visa());
    expect(f.rule).toEqual({ identity: 'gc', years: 3, country: 'MEX', shown: { s: 'free', d: '180 days', chk: '2026-12-02' },
      claimed: { s: 'visa', d: null }, source: 'https://www.gob.mx/sre', credit: 'Lin' });
    expect(f.message).toBe(null);
  });
  it('needs the choice or a message', () => {
    expect(code(() => checkFeedback(visa({}, { claimed: {} })))).toBe('empty');
    expect(checkFeedback(visa({ message: 'Now needs an eTA' }, { claimed: {} })).rule.claimed.s).toBe(null);
  });
  it('is only for the visa page', () => {
    expect(code(() => checkFeedback(visa({ page: 'trip' })))).toBe('page');
  });
  it('takes any passport by its two-letter code, alone or with a US visa or green card', () => {
    for (const identity of ['cn', 'vs', 'us', 'sg', 'in', 'in-vs', 'ph']) {
      expect(checkFeedback(visa({}, { identity, years: null })).rule).toMatchObject({ identity, years: null });
      expect(code(() => checkFeedback(visa({}, { identity, years: 3 })))).toBe('rule'); // the 3 years are about a green card
    }
    for (const identity of ['gc', 'in-gc', 'ph-gc']) for (const years of [0, 3, null])
      expect(checkFeedback(visa({}, { identity, years })).rule).toMatchObject({ identity, years });
  });
  it('checks identity, years, country and the statuses', () => {
    for (const identity of ['', 'uk1', 'IN', 'in-us', 'in-', 'xgc', 'india', null, 3]) expect(code(() => checkFeedback(visa({}, { identity })))).toBe('rule');
    expect(code(() => checkFeedback(visa({}, { identity: 'us', years: 3 })))).toBe('rule');
    expect(code(() => checkFeedback(visa({}, { country: 'mx' })))).toBe('rule');
    expect(code(() => checkFeedback(visa({}, { shown: { s: 'maybe' } })))).toBe('rule');
    expect(code(() => checkFeedback(visa({}, { claimed: { s: 'sure' } })))).toBe('claimed');
    expect(code(() => checkFeedback(visa({}, { claimed: { s: 'free', d: 0 } })))).toBe('days');
    expect(code(() => checkFeedback(visa({}, { claimed: { s: 'free', d: 1.5 } })))).toBe('days');
    expect(checkFeedback(visa({}, { claimed: { s: 'free', d: 90 } })).rule.claimed.d).toBe(90);
  });
  it('takes only https source links', () => {
    expect(cleanUrl('https://travel.state.gov/x?y=1')).toBe('https://travel.state.gov/x?y=1');
    for (const u of ['http://gob.mx', 'javascript:alert(1)', 'https://user:pw@gob.mx', 'gob.mx', 'https://localhost/']) expect(code(() => cleanUrl(u))).toBe('source');
    expect(code(() => cleanUrl('https://x.co/' + 'a'.repeat(500)))).toBe('source');
  });
  it('keeps links and addresses out of the public thanks name', () => {
    for (const c of ['a@b.com', 'see https://spam', 'www.spam', 'buy.com', 'two\nlines', 'x'.repeat(41)]) expect(code(() => checkFeedback(visa({}, { credit: c })))).toBe('credit');
    expect(checkFeedback(visa({}, { credit: '  林 L. ' })).rule.credit).toBe('林 L.');
  });
});

describe('cleaning typed text', () => {
  it('drops control and direction characters and makes line ends plain', () => {
    expect(cleanText('a\u0000b\r\nc‮d​', 100, 'm')).toBe('ab\ncd');
    expect(cleanText('  ', 100, 'm')).toBe(null);
    expect(code(() => cleanText(5, 100, 'm'))).toBe('m');
  });
});
