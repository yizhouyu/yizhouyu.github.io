// Random ids, edit tokens and hashes. Everything random comes from crypto.getRandomValues (a secure source),
// never Math.random, because an id or a token someone can guess would let them see or change somebody's map.

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const ID_LENGTH = 8;
export const ID_PATTERN = /^[0-9A-Za-z]{8}$/;

// 8 characters of base62: 62^8 ≈ 2 × 10^14 possible ids, so nobody finds the maps by trying addresses.
export function newId() {
  let id = '';
  while (id.length < ID_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    for (const b of bytes) {
      // 248 = 4 × 62: bytes from 248 up are skipped, so that every character is equally likely
      if (b < 248 && id.length < ID_LENGTH) id += BASE62[b % 62];
    }
  }
  return id;
}

// The edit token: 32 random bytes (256 bits) as base64url, given once to the maker's browser.
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// SHA-256 of a string, as 64 hex characters. The database keeps only the hash of a token: even someone who read
// the whole database could not change a map with what they found there.
export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Compare two hashes in constant time (the time taken does not tell how many characters matched).
export function sameHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  const enc = new TextEncoder();
  return crypto.subtle.timingSafeEqual(enc.encode(a), enc.encode(b));
}
