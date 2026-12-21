// "Feedback / 反馈": one dialog for every page of yizhouyu.dev (home, /trip/, /vlogs/, /demo/visa/), sent to the
// site-feedback Worker (workers/site-feedback/) at /api/feedback on the same origin.
//
//   import { openFeedback } from '/assets/feedback.js?v=…';
//   openFeedback({
//     page: 'vlogs',                       // home | trip | trip-make | vlogs | visa
//     lang: 'en',                          // en | zh | es: the dialog's language (all of it)
//     ver: '48756890',                     // the page's asset version (hex), optional
//     view: { map: 'world', place: 'kyoto' },  // short codes only: never typed text, never the # part of the address
//     where: 'Vlog map · World',           // the same, in words, shown under the form ("Sent with it: …")
//     track: (name, params) => {},         // optional: the page's own counter (feedback_open, feedback_sent)
//     // a visa rule report instead of general feedback:
//     rule: { identity, years, country, shown: { s, d, chk } },
//     context: ['Chinese passport + green card (3+ yrs) → Mexico', 'Visa-free · 180 days'],  // what the card says, in words
//     choices: [['free', 'Visa-free'], …],  // the statuses in the page's own words
//     issueUrl: 'https://github.com/…',     // optional: "Prefer GitHub?" link
//   });
//
// Nothing is sent until the visitor presses Send. Turnstile (Cloudflare's spam check) is loaded only when the dialog
// first opens. The dialog is an overlay (<dialog> with showModal), so nothing on the page moves.

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const qs = new URLSearchParams(location.search);
const CFG = {
  // same origin in production; on a local server ?fbapi=http://127.0.0.1:8787/api/feedback points at `wrangler dev`
  endpoint: (LOCAL && qs.get('fbapi')) || '/api/feedback',
  // the public site key of the Turnstile widget "site-feedback" (hostname yizhouyu.dev); locally, Cloudflare's test key
  // that always passes (or ?fbts=3x00000000000000000000FF to see the interactive challenge)
  sitekey: LOCAL ? (qs.get('fbts') || '1x00000000000000000000AA') : '0x4AAAAAAGhpcyskNK87z7MH',
};
const TEST = typeof window.__fbTest === 'object' && window.__fbTest; // set only by the automated tests: no Turnstile, token from the test

const T = {
  en: {
    title: 'Feedback', ruleTitle: 'This rule changed?',
    message: 'Your message', ruleMessage: 'Anything else (optional)',
    email: 'Email (optional)', emailHint: 'Only to reply to you. Deleted after 90 days.',
    now: 'What is it now?', days: 'Days allowed (optional)',
    source: 'Source link (optional, an official page is best)',
    credit: 'Thank me on the page as (optional)', creditHint: 'Public. Shown only after the change is checked.',
    sentWith: 'Sent with it: ', device: { phone: 'phone', tablet: 'tablet', desktop: 'computer' }, langName: 'English', version: 'page version',
    send: 'Send', sending: 'Sending…', cancel: 'Cancel', close: 'Close',
    thanks: 'Thanks, received.', ruleThanks: 'Thanks. I will check it against an official source before changing the map.',
    github: 'Prefer GitHub? Open an issue',
    err: {
      message: 'Please write a little more.', email: 'That email address does not look right.',
      source: 'The source must be a link starting with https://', credit: 'The name cannot contain a link or an email address.',
      empty: 'Choose what it is now, or write a few words.', days: 'Days must be a whole number from 1.',
      limit: 'Too many messages from here today. Please try again later.',
      challenge: 'The spam check did not load or did not pass. Please try again.',
      net: 'Could not send. Please try again later.',
      busy: 'Feedback is paused for now. Please try again tomorrow.',
    },
  },
  zh: {
    title: '反馈', ruleTitle: '这条规则变了？',
    message: '想说的话', ruleMessage: '还有什么（可选）',
    email: '邮箱（可选）', emailHint: '只用来回复你，90 天后删除。',
    now: '现在是什么情况？', days: '允许停留天数（可选）',
    source: '来源链接（可选，官方页面最好）',
    credit: '致谢署名（可选）', creditHint: '会公开显示，核实并改好之后才会出现。',
    sentWith: '一起发送：', device: { phone: '手机', tablet: '平板', desktop: '电脑' }, langName: '中文', version: '页面版本',
    send: '发送', sending: '正在发送…', cancel: '取消', close: '关闭',
    thanks: '收到了，谢谢。', ruleThanks: '谢谢。我会先对照官方来源核实，再改地图。',
    github: '习惯用 GitHub？去提 issue',
    err: {
      message: '再多写几个字吧。', email: '邮箱格式好像不对。',
      source: '来源要是 https:// 开头的链接。', credit: '署名里不能有链接或邮箱。',
      empty: '选一下现在的情况，或者写几个字。', days: '天数要是从 1 开始的整数。',
      limit: '这里今天发得太多了，请晚点再试。',
      challenge: '防垃圾验证没加载出来或没通过，请再试一次。',
      net: '没发出去，请稍后再试。',
      busy: '反馈暂时关闭了，请明天再试。',
    },
  },
  es: {
    title: 'Comentarios', ruleTitle: '¿Cambió esta regla?',
    message: 'Tu mensaje', ruleMessage: 'Algo más (opcional)',
    email: 'Correo electrónico (opcional)', emailHint: 'Solo para responderte. Se borra a los 90 días.',
    now: '¿Cómo es ahora?', days: 'Días permitidos (opcional)',
    source: 'Enlace a la fuente (opcional; mejor si es una página oficial)',
    credit: 'Nombre para el agradecimiento (opcional)', creditHint: 'Es público. Aparece solo después de comprobar el cambio.',
    sentWith: 'Se envía también: ', device: { phone: 'teléfono', tablet: 'tableta', desktop: 'computadora' }, langName: 'Español', version: 'versión de la página',
    send: 'Enviar', sending: 'Enviando…', cancel: 'Cancelar', close: 'Cerrar',
    thanks: 'Recibido, gracias.', ruleThanks: 'Gracias. Lo voy a comprobar en una fuente oficial antes de cambiar el mapa.',
    github: '¿Prefieres GitHub? Abre un issue',
    err: {
      message: 'Escribe un poco más, por favor.', email: 'Ese correo no parece correcto.',
      source: 'La fuente debe ser un enlace que empiece con https://', credit: 'El nombre no puede llevar un enlace ni un correo.',
      empty: 'Elige cómo es ahora o escribe unas palabras.', days: 'Los días deben ser un número entero desde 1.',
      limit: 'Hoy ya se enviaron demasiados mensajes desde aquí. Inténtalo más tarde.',
      challenge: 'La verificación contra spam no cargó o no se completó. Inténtalo de nuevo.',
      net: 'No se pudo enviar. Inténtalo más tarde.',
      busy: 'Los comentarios están en pausa. Inténtalo mañana.',
    },
  },
};
const HTML_LANG = { en: 'en', zh: 'zh-Hans', es: 'es' }, TS_LANG = { en: 'en', zh: 'zh-cn', es: 'es' };
const WORKER_LANGS = ['en', 'zh']; // what the Worker takes as `lang`; another language goes as 'en' with its code in view.lang

const CSS = `
dialog.fb{box-sizing:border-box;width:min(520px,calc(100vw - 32px));max-width:none;max-height:min(88vh,760px);overflow:auto;margin:auto;
  border:1px solid var(--ink);border-radius:0;background:var(--bg);color:var(--ink);padding:26px 28px 22px;font:400 14.5px/1.55 var(--font,var(--sys,system-ui,sans-serif));text-align:left}
dialog.fb::backdrop{background:rgba(8,10,14,.55)}
.fb h2{font:700 15px/1.3 var(--disp,var(--font,var(--sys,system-ui)));letter-spacing:.05em;text-transform:uppercase;margin:0 40px 12px 0}
.fb:lang(zh-Hans) h2{letter-spacing:.02em;text-transform:none}
.fb .x{position:sticky;float:right;top:0;margin:-14px -16px 0 0;width:40px;height:40px;font-size:22px;line-height:1;color:var(--muted);background:none;border:0;cursor:pointer}
.fb .x:hover{color:var(--ink)}
.fb .ctx{margin:0 0 6px;padding:8px 0 8px 12px;border-left:3px solid var(--accent)}
.fb .ctx p{margin:0;color:var(--ink-2)}
.fb .ctx p:first-child{color:var(--ink);font-weight:600}
.fb label,.fb legend{display:block;font-weight:600;margin:14px 0 5px;padding:0;color:var(--ink)}
.fb fieldset{border:0;margin:0;padding:0;min-width:0}
.fb .opts{display:flex;flex-wrap:wrap;gap:4px 16px}
.fb .opts label{display:inline-flex;align-items:center;gap:6px;margin:0;font-weight:400;min-height:32px;cursor:pointer}
.fb .opts input{accent-color:var(--accent);margin:0}
.fb textarea,.fb input.t{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.45;color:var(--ink);
  background:var(--bg-2,var(--bg));border:1px solid var(--line);border-radius:0;padding:8px 10px;margin:0}
.fb input.n{width:7em}
.fb textarea{min-height:120px;resize:vertical}
.fb textarea:focus,.fb input.t:focus{outline:2px solid var(--accent);outline-offset:-1px;border-color:var(--accent)}
.fb .hint{margin:4px 0 0;color:var(--muted);font-size:13px}
.fb .sent{margin:14px 0 0;color:var(--muted);font-size:13px}
.fb .ts:not(:empty){margin-top:12px}
.fb .msg{margin:12px 0 0;font-weight:600;color:var(--ink)}
.fb .msg:empty{display:none}
.fb .row{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:10px;margin-top:16px}
.fb .row .gh{margin-right:auto;font-size:13px;color:var(--muted)}
.fb .row button{min-height:40px;padding:0 16px;border:1px solid var(--line);border-radius:0;background:none;color:var(--ink);font:inherit;font-weight:600;cursor:pointer}
.fb .row button.go{background:var(--accent);border-color:var(--accent);color:var(--on-accent,#fff)}
.fb .row button:disabled{opacity:.6;cursor:default}
.fb a{color:inherit;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:3px}
.fb .hp{position:absolute!important;left:-10000px!important;width:1px;height:1px;overflow:hidden}
.fb .done p{margin:0 0 4px}
@media (max-width:600px){dialog.fb{padding:22px 18px 18px}}
`;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let uid = 0;
const field = (label, input, hint) => {
  const id = 'fb' + (++uid); input.id = id;
  const l = el('label', '', label); l.htmlFor = id;
  const out = [l, input];
  if (hint) { const h = el('p', 'hint', hint); h.id = id + 'h'; input.setAttribute('aria-describedby', h.id); out.push(h); }
  return out;
};
const input = (type, cls, max) => { const i = el('input', cls); i.type = type; if (max) i.maxLength = max; return i; };

export function deviceKind() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  return !coarse ? 'desktop' : Math.min(innerWidth, innerHeight) <= 820 ? 'phone' : 'tablet';
}

/* ---------- Turnstile ---------- */
let tsLoad = null;
function loadTurnstile() {
  if (tsLoad) return tsLoad;
  tsLoad = new Promise((resolve, reject) => {
    window.__fbTsReady = () => resolve(window.turnstile);
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__fbTsReady';
    s.async = true;
    s.onerror = () => { tsLoad = null; reject(new Error('turnstile')); };
    document.head.append(s);
  });
  return tsLoad;
}
const darkNow = () => {
  const t = document.documentElement.getAttribute('data-theme');
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
// One widget per dialog. `token()` waits (up to 15 s) for a fresh token; each token is used once.
function challenge(box, lang) {
  if (TEST) return { token: async () => TEST.token || 'test-token', reset() {} };
  let tok = '', waiters = [], wid = null, failed = false;
  const give = v => { waiters.splice(0).forEach(w => w(v)); };
  loadTurnstile().then(ts => {
    wid = ts.render(box, {
      sitekey: CFG.sitekey, language: TS_LANG[lang], theme: darkNow() ? 'dark' : 'light',
      appearance: 'interaction-only', size: 'flexible',
      callback: t => { tok = t; failed = false; give(t); },
      'expired-callback': () => { tok = ''; },
      'error-callback': () => { tok = ''; failed = true; give(''); return true; },
    });
  }, () => { failed = true; give(''); });
  return {
    token: () => tok ? Promise.resolve(tok) : failed && !window.turnstile ? Promise.resolve('')
      : new Promise(r => { waiters.push(r); setTimeout(() => r(tok), 15000); }),
    reset() { tok = ''; if (wid != null && window.turnstile) window.turnstile.reset(wid); },
  };
}

/* ---------- the dialog ---------- */
let styled = false;
const dialogs = new Map(); // one per page + language + kind (+ place for a rule report), so a half-written message survives closing

export function openFeedback(o) {
  if (!styled) { const s = el('style'); s.textContent = CSS; document.head.append(s); styled = true; }
  const lang = T[o.lang] ? o.lang : 'en', t = T[lang], isRule = !!o.rule;
  const key = [o.page, lang, isRule ? `${o.rule.identity}.${o.rule.years ?? ''}.${o.rule.country}` : 'general'].join('|');
  let d = dialogs.get(key);
  if (!d || d.dataset.done) { if (d) d.remove(); d = build(o, lang, t, isRule); dialogs.set(key, d); }
  d.__opts = o;
  d.querySelector('.sent').textContent = t.sentWith + [o.where, t.langName, t.device[deviceKind()], t.version].filter(Boolean).join(' · ');
  for (const other of document.querySelectorAll('dialog.fb[open]')) other.close();
  d.showModal();
  if (o.track) o.track('feedback_open', { kind: isRule ? 'visa_rule' : 'general' });
  return d;
}

function build(o, lang, t, isRule) {
  const d = el('dialog', 'fb');
  d.lang = HTML_LANG[lang];
  d.setAttribute('aria-labelledby', 'fbt' + (++uid));
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); x.onclick = () => d.close();
  const h = el('h2', '', isRule ? t.ruleTitle : t.title); h.id = 'fbt' + uid;
  const f = el('form'); f.noValidate = true;
  d.append(x, h, f);

  const ctl = {};
  if (isRule) {
    const ctx = el('div', 'ctx'); (o.context || []).forEach(line => ctx.append(el('p', '', line))); f.append(ctx);
    const fs = el('fieldset'), lg = el('legend', '', t.now), opts = el('div', 'opts'); fs.append(lg, opts);
    ctl.claimed = [];
    for (const [v, label] of o.choices || []) {
      const l = el('label'), r = input('radio'); r.name = 'claimed' + uid; r.value = v; l.append(r, document.createTextNode(label)); opts.append(l); ctl.claimed.push(r);
    }
    ctl.days = input('number', 't n'); ctl.days.min = 1; ctl.days.max = 3650; ctl.days.step = 1; ctl.days.inputMode = 'numeric';
    ctl.source = input('url', 't', 500); ctl.source.placeholder = 'https://'; ctl.source.inputMode = 'url';
    f.append(fs, ...field(t.days, ctl.days), ...field(t.source, ctl.source));
  }
  ctl.message = el('textarea'); ctl.message.maxLength = 2000; ctl.message.rows = isRule ? 3 : 5;
  if (!isRule) ctl.message.required = true;
  ctl.email = input('email', 't', 200); ctl.email.autocomplete = 'email'; ctl.email.inputMode = 'email';
  f.append(...field(isRule ? t.ruleMessage : t.message, ctl.message), ...field(t.email, ctl.email, t.emailHint));
  if (isRule) { ctl.credit = input('text', 't', 40); ctl.credit.autocomplete = 'nickname'; f.append(...field(t.credit, ctl.credit, t.creditHint)); }
  // the honeypot: people never see it (off-screen, skipped by Tab and screen readers); scripts that fill every box do
  const hp = el('div', 'hp'); hp.setAttribute('aria-hidden', 'true'); ctl.hp = input('text', '', 200); ctl.hp.name = 'website'; ctl.hp.tabIndex = -1; ctl.hp.autocomplete = 'off'; hp.append(ctl.hp); f.append(hp);

  const sent = el('p', 'sent'), ts = el('div', 'ts'), msg = el('p', 'msg'); msg.setAttribute('aria-live', 'polite');
  const row = el('div', 'row');
  if (isRule && o.issueUrl) { const a = el('a', 'gh', t.github); a.href = o.issueUrl; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a); }
  const cancel = el('button', '', t.cancel); cancel.type = 'button'; cancel.onclick = () => d.close();
  const go = el('button', 'go', t.send); go.type = 'submit';
  row.append(cancel, go);
  f.append(sent, ts, msg, row);
  document.body.append(d);

  const ch = challenge(ts, lang);
  let opened = Date.now();
  d.addEventListener('close', () => { if (d.dataset.done) { d.remove(); for (const [k, v] of dialogs) if (v === d) dialogs.delete(k); } });
  // a click on the dimmed page around the dialog closes it (the text stays for next time); a click inside never does
  d.addEventListener('click', e => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  });

  f.addEventListener('submit', async e => {
    e.preventDefault();
    const o = d.__opts;
    msg.textContent = '';
    const days = isRule && ctl.days.value.trim() ? Number(ctl.days.value) : null;
    const local = !isRule ? (ctl.message.value.trim().length < 2 ? 'message' : null)
      : days != null && !(Number.isInteger(days) && days >= 1 && days <= 3650) ? 'days'
      : !ctl.claimed.some(r => r.checked) && !ctl.message.value.trim() ? 'empty'
      : ctl.source.value.trim() && !/^https:\/\/[^\s/]+\.[^\s]+/i.test(ctl.source.value.trim()) ? 'source' : null;
    if (local) { msg.textContent = t.err[local]; return; }
    go.disabled = true; go.textContent = t.sending;
    const body = {
      kind: isRule ? 'visa_rule' : 'general', page: o.page, lang: WORKER_LANGS.includes(lang) ? lang : 'en', ver: o.ver || '', device: deviceKind(),
      view: WORKER_LANGS.includes(lang) ? o.view || null : { ...o.view, lang },
      message: ctl.message.value, email: ctl.email.value.trim(), hp: ctl.hp.value, t: Date.now() - opened,
    };
    if (isRule) {
      const c = ctl.claimed.find(r => r.checked);
      body.rule = { ...o.rule, claimed: { s: c ? c.value : null, d: days }, source: ctl.source.value.trim(), credit: ctl.credit.value.trim() };
    }
    let code = 'net';
    try {
      body.token = await ch.token();
      if (!body.token) code = 'challenge';
      else {
        const res = await fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' });
        const r = await res.json().catch(() => ({}));
        code = r.ok ? null : (t.err[r.error] ? r.error : res.status === 429 ? 'limit' : 'net');
      }
    } catch { code = 'net'; }
    ch.reset();
    go.disabled = false; go.textContent = t.send;
    if (code) { msg.textContent = t.err[code]; return; }
    if (o.track) o.track('feedback_sent', { kind: body.kind });
    d.dataset.done = '1';
    const done = el('div', 'done'); done.setAttribute('role', 'status');
    done.append(el('p', '', isRule ? t.ruleThanks : t.thanks));
    const r2 = el('div', 'row'), c2 = el('button', 'go', t.close); c2.type = 'button'; c2.onclick = () => d.close(); r2.append(c2); done.append(r2);
    f.replaceWith(done);
    c2.focus();
  });
  // an error goes away as soon as the form is changed (it stayed under a long, valid message until the next Send)
  const clearMsg = () => { if (!go.disabled) msg.textContent = ''; };
  f.addEventListener('input', clearMsg); f.addEventListener('change', clearMsg);
  d.addEventListener('focusin', () => { if (!d.__seen) { d.__seen = 1; opened = Date.now(); } });
  return d;
}
