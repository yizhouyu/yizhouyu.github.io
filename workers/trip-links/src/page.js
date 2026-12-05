// The page at /m/<id>: the very map page of the site (/trip/, from GitHub Pages), with a few changes made on the way through
// by HTMLRewriter (Cloudflare's streaming HTML editor, so the page is never parsed as a whole):
//   - <base href="/trip/">: the page's own files (style.css, app.js, data/…) load from /trip/ as usual
//   - the <title>, description, Open Graph and Twitter tags say whose map this is and point at its own picture
//   - <meta name="robots" content="noindex">: people's maps stay out of search engines
//   - <meta name="trip-map" …>: the map itself, which the page's script reads to show it
import { preview } from './text.js';

// For text put into the page as markup: & < > " ' become entities, so a name can never turn into a tag or end an attribute
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const shortUrl = (env, id) => `${env.SITE_ORIGIN}/m/${id}`;
// The picture's address carries its version, so that a changed map gets a new picture in chat apps (they keep old ones)
export const imageUrl = (env, id, version) => `${env.SITE_ORIGIN}/m/${id}.png?v=${version.toString(36)}`;

// row: the map's row in the database; map: the decoded map; version: its picture's version (null: no picture)
export async function mapPage(env, row, map, version) {
  const origin = await fetch(new URL(env.PAGE_PATH, env.SITE_ORIGIN), { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!origin.ok) return notice(502, 'The map page could not be loaded. Try again in a minute.', '地图页面没能加载，过一分钟再试。');
  const p = preview(map, row.view, row.lang);
  const url = shortUrl(env, row.id);
  const img = version ? imageUrl(env, row.id, version) : `${env.SITE_ORIGIN}${env.PAGE_PATH}cover-make.jpg`;
  // The tags that say what the page is are taken out and written anew, every value escaped by esc()
  const tags = [
    `<meta name="description" content="${esc(p.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:title" content="${esc(p.title)}">`,
    `<meta property="og:description" content="${esc(p.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta property="og:image:alt" content="${esc(p.alt)}">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
    `<meta name="robots" content="noindex">`,
    `<meta name="trip-map" content="${esc(row.state)}" data-id="${esc(row.id)}" data-view="${esc(row.view)}" data-lang="${esc(row.lang)}">`,
  ];
  const drop = { element: e => e.remove() };
  const page = new HTMLRewriter()
    .on('head', { element: e => {
      e.prepend(`<base href="${esc(env.PAGE_PATH)}">`, { html: true });
      e.append(tags.join('\n') + '\n', { html: true });
    } })
    .on('title', { element: e => e.setInnerContent(p.title) }) // (setInnerContent escapes text on its own)
    .on('meta[name="description"], link[rel="canonical"], meta[property="og:title"], meta[property="og:description"]', drop)
    .on('meta[property="og:url"], meta[property="og:image"], meta[property="og:image:alt"], meta[name="twitter:image"], meta[name="robots"]', drop)
    .transform(origin);
  return new Response(page.body, { status: 200, headers: htmlHeaders() });
}

function htmlHeaders() {
  return { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
}

// A small page of its own, for "removed", "not found" and errors: both languages, light and dark, a way to make a map
export function notice(status, en, zh) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(en)}</title>
<style>
  :root { --bg: #fff; --ink: #0B0D12; --muted: #5b6070; --accent: #1E45FF; color-scheme: light dark; }
  @media (prefers-color-scheme: dark) { :root { --bg: #0B0D12; --ink: #F2F3F7; --muted: #9aa0b0; --accent: #6F8BFF; } }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--ink);
         font: 17px/1.5 system-ui, -apple-system, "PingFang SC", "Noto Sans CJK SC", sans-serif; }
  main { max-width: 30rem; padding: 0 16px; }
  p { margin: 0 0 .4rem; } .zh { color: var(--muted); } a { color: var(--accent); }
</style>
</head>
<body>
<main>
<p>${esc(en)}</p>
<p class="zh" lang="zh-Hans">${esc(zh)}</p>
<p><a href="/trip/make/">Make your own map · 做一张你自己的地图 →</a></p>
</main>
</body>
</html>`;
  return new Response(html, { status, headers: htmlHeaders() });
}
