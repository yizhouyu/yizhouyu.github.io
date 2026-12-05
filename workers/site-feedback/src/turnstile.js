// Turnstile (Cloudflare's check that a person, not a script, pressed Send). The page gets a token from the widget;
// here it is checked with Cloudflare. The visitor's address is not passed on (the `remoteip` field is optional).
export const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function human(env, token) {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  if (!env.TURNSTILE_SECRET) return false; // never accept without the secret: a missing secret is a setup mistake
  const body = new FormData();
  body.set('secret', env.TURNSTILE_SECRET);
  body.set('response', token);
  try {
    const res = await fetch(SITEVERIFY, { method: 'POST', body });
    if (!res.ok) return false;
    const r = await res.json();
    if (!r.success) return false;
    // the token must have been made on one of our own pages (test keys report "example.com", accepted only in development)
    const hosts = (env.ALLOWED_ORIGINS || '').split(/\s+/).filter(Boolean).map(o => new URL(o).hostname);
    if (env.TURNSTILE_ANY_HOST === '1') return true;
    return hosts.includes(r.hostname);
  } catch {
    return false;
  }
}
