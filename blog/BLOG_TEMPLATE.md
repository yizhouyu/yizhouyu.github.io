# Blog post template (soft look, same as the home page)

Copy `blog/posts/cultivation-ai/index.html` to `blog/posts/<slug>/index.html` and edit the marked parts. Shared CSS/JS come from `/assets/site.css` and `/assets/site.js`; the nav between the `site-nav` markers is written by `tools/site_nav.py` (add the new post's folder to nothing: it finds every `blog/posts/*/index.html`; run it after copying). See `.claude/CLAUDE.md` for the full workflow.

## Skeleton

```html
<!DOCTYPE html>
<html lang="en" class="post-pg soft soft-ui one-lang">
<head>
  <!-- analytics block (GA, Cloudflare, GoatCounter): copy verbatim from an existing post -->
  <meta charset="UTF-8">
  <!-- ?notrack=1 guard against Cloudflare's injected beacon (inline <script>): copy verbatim from an existing post -->
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>POST TITLE - Yizhou Yu</title>
  <meta name="description" content="ONE-SENTENCE DEK">
  <link rel="canonical" href="https://yizhouyu.dev/blog/posts/SLUG/">
  <link rel="alternate" type="application/rss+xml" title="Yizhou Yu · Writing" href="https://yizhouyu.dev/blog/feed.xml">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Yizhou Yu">
  <meta property="og:title" content="POST TITLE">
  <meta property="og:description" content="ONE-SENTENCE DEK">
  <meta property="og:url" content="https://yizhouyu.dev/blog/posts/SLUG/">
  <meta property="og:image" content="https://yizhouyu.dev/blog/posts/SLUG/images/og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@yizhou_yu">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting","headline":"POST TITLE","description":"ONE-SENTENCE DEK","datePublished":"YYYY-MM-DDT09:00:00-04:00","dateModified":"YYYY-MM-DDT09:00:00-04:00","url":"https://yizhouyu.dev/blog/posts/SLUG/","mainEntityOfPage":"https://yizhouyu.dev/blog/posts/SLUG/","image":"https://yizhouyu.dev/blog/posts/SLUG/images/og.jpg","keywords":"TAGS","inLanguage":"en","author":{"@type":"Person","name":"Yizhou Yu","url":"https://yizhouyu.dev/"}}</script>
  <meta name="color-scheme" content="light dark">
  <!-- favicon + theme snippet: copy verbatim -->
  <!-- Archivo link + Noto Sans SC link ending in &text= (filled by tools/cjk_subset.py) -->
  <link rel="stylesheet" href="/assets/site.css?v=c8c4b4e6">
<!-- site-head: written by tools/site_nav.py; do not edit here -->
<link rel="stylesheet" href="/assets/nav.css?v=d5e411e3">
<!-- /site-head -->
</head>
<body>
<!-- site-nav: written by tools/site_nav.py (the one template of the site nav); do not edit here -->
<div class="snav-wrap"><header class="snav">
    <div class="brand">
      <a class="yzy" href="/" aria-label="YZY — Yizhou Yu, home"><span class="y1">Y</span><span class="z">Z</span><span class="y2">Y</span></a>
      <span class="who"><span lang="en">Yizhou Yu</span><span lang="zh-Hans">俞奕舟</span></span>
    </div>
    <nav class="cells" aria-label="Site">
      <a href="/blog/" aria-current="page"><span lang="en">Writing</span><span lang="zh-Hans">文章</span></a>
      <a href="/demo/"><span lang="en">Demos</span><span lang="zh-Hans">作品</span></a>
      <a href="/vlogs/"><span lang="en">Vlogs</span><span lang="zh-Hans">视频</span></a>
      <a href="/weeks/"><span lang="en">Weeks</span><span lang="zh-Hans">周历</span></a>
      <span class="nav-sep" aria-hidden="true"></span>
      <a href="/#now" data-sec="now"><span lang="en">Now</span><span lang="zh-Hans">近况</span></a>
      <a href="/#contact-sec" data-sec="contact-sec"><span lang="en">About</span><span lang="zh-Hans">关于</span></a>
      <a href="/#work" data-sec="work"><span lang="en">Work</span><span lang="zh-Hans">工作</span></a>
    </nav>
    <div class="lg" role="group" aria-label="Language / 语言" data-off aria-hidden="true"><button type="button" data-lang-set="en" lang="en" disabled tabindex="-1">EN</button><button type="button" data-lang-set="zh" lang="zh-Hans" disabled tabindex="-1">中文</button></div>
    <button class="tt" type="button" data-theme-toggle><svg class="tt-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor"/></svg><span data-theme-label>Light</span></button>
</header></div>
<script src="/assets/nav.js?v=50c4dd21"></script>
<!-- /site-nav -->
<div class="frame">
  <div class="page" style="grid-template-columns:minmax(0,1fr)">
    <main class="main">
      <article data-tags="Tag1,Tag2">
        <header class="ph bh">
          <span class="topo" aria-hidden="true"></span>
          <div class="bh-in">
            <p class="crumbs"><a class="cap" href="/blog/">← Writing</a><span class="cap">/</span><span class="cap">Essay 04 of 04</span></p>
            <h1>POST TITLE (wrap Chinese in <span class="zh" lang="zh-Hans">…</span>)</h1>
            <p class="dek">ONE-SENTENCE DEK (same as meta description)</p>
          <div class="facts">
            <div><span class="cap">Published</span><b><time datetime="YYYY-MM-DD">Mon D, YYYY</time></b></div>
            <div><span class="cap">Reading</span><b data-reading>N min</b></div>
            <div><span class="cap">Filed</span><b>Topic · Topic</b></div>
            <div class="gc-wait"><span class="cap">Read by</span><b data-gc-path="/blog/posts/SLUG/" hidden></b></div>
          </div>
          </div>
        </header>
        <figure class="cover"><img src="/blog/posts/SLUG/images/cover.jpg" alt="…"></figure>
        <div class="bodywrap">
          <div class="post-content">
            <!-- body: h2, p, ul/ol, h3, img, table, blockquote, code, hr. Only these are styled. -->
          </div>
          <footer class="after">
            <nav class="pn" aria-label="More writing">
              <a class="prev" href="/blog/posts/OLDER/" rel="prev"><span class="cap">← Older</span><h3>Older title</h3></a>
              <a class="next" href="/blog/posts/NEWER/" rel="next"><span class="cap">Newer →</span><h3>Newer title</h3></a>
            </nav>
            <div class="comments" data-giscus></div>
          </footer>
        </div>
      </article>
    </main>
  </div>
  <!-- footer.foot: copy verbatim -->
</div>
<script src="/assets/site.js?v=dd39cd86"></script>
</body>
</html>
```

## Notes

- `site.js` fills in reading time, the live view count, the Giscus comments (at `[data-giscus]`) and the pull-quote style. The "N min" in the HTML is only a fallback.
- Look: the `<html>` class `post-pg soft soft-ui one-lang` gives the home page's soft look (faint page, white sheet with contour lines, rounded body card); all of it is in `/assets/site.css`, so never add per-post CSS. `one-lang` keeps a Chinese word such as 养成系 visible in an English title. The empty `<span class="topo" aria-hidden="true"></span>` in the head draws the contour lines (from `/assets/site.css`): copy it as is.
- The list entry in `blog/index.html` is `<li class="item"><a class="card" href="…">` like the others (`tools/build_feed.py` reads it).
- Use root-absolute paths for links and images.
- First `<h2>` is numbered 01 automatically.
- Omit the `prev` or `next` link at either end of the series.
- After editing: `python3 tools/cjk_subset.py`.
- Checklist: list entry in `blog/index.html` + home "Writing" + `paths` in `assets/site.js` + a `<url>` in `sitemap.xml` + `python3 tools/build_feed.py` (RSS); cover, `cover-thumb` and a 1200×630 `og.jpg` (JPEG, for link previews); dark mode and 375 px checked.
- Embed a YouTube video with `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/VIDEO_ID" title="…" loading="lazy" allowfullscreen …></iframe></div>` plus a `<p class="video-cap">` with a "Watch on YouTube" link.
