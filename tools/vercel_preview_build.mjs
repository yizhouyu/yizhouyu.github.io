// Runs only on Vercel (vercel.json buildCommand). Production stays on GitHub Pages; Vercel is for per-PR previews.
// Strips the visitor-counting scripts (Google tag, Cloudflare beacon, GoatCounter) from every served .html file in the
// build copy, so a preview never counts as a visit. The files in git are not changed. The map pages (/trip/, /vlogs/,
// /demo/visa/) already count only on the real host (track.js), so they need nothing.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['.git', 'node_modules', 'tests', 'tools']);
const COUNTERS = /googletagmanager\.com|cloudflareinsights\.com|gc\.zgo\.at|gtag\('config'/;
let files = 0, removed = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith('.html')) strip(p);
  }
}
function strip(p) {
  const src = readFileSync(p, 'utf8');
  const out = src.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => (COUNTERS.test(m) ? (removed++, '') : m));
  if (out !== src) { writeFileSync(p, out); files++; }
}
walk('.');
console.log(`preview build: removed ${removed} counter scripts from ${files} pages`);
