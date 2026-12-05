// Random ids and hashes. Everything random comes from crypto.getRandomValues (a secure source), never Math.random.
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const ID_PATTERN = /^[0-9A-Za-z]{10}$/;

export function newId(length = 10) {
  let id = '';
  while (id.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      // 248 = 4 × 62: bytes from 248 up are skipped, so that every character is equally likely
      if (b < 248 && id.length < length) id += BASE62[b % 62];
    }
  }
  return id;
}

// SHA-256 of a string, as 64 hex characters
export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
