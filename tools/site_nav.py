#!/usr/bin/env python3
"""The site nav: one template, written into every page that has it.

Every tab of the site (Writing and each essay, Demos, Vlogs, and the home page with Now, About and Work) shows the same
nav: the pill of /demo/, the same size, place and order on every page, so it does not jump between pages. Its styles are
in assets/nav.css (self-contained: /vlogs/ has no site.css), its behaviour in assets/nav.js; this tool writes the markup,
between <!-- site-nav --> and <!-- /site-nav --> right after <body>, with the tab of the page marked (aria-current="page"),
and the link to nav.css between <!-- site-head --> and <!-- /site-head --> in <head> (put after the page's own stylesheet
when the block is missing).

Pages in both languages (the home page, /demo/) also get, in that head block, the script that picks the language before
the page is drawn: ?lang= > localStorage 'demo.lang' > the browser's language. /vlogs/ also gets the nav's fonts there
(its own Archivo is a subset of two weights).
On pages in one language the EN / 中文 switch keeps its place but is hidden (data-off). /vlogs/ picks its language
itself (data-lang="app"). /weeks/ is another repository (life-in-weeks-nextjs): its copy of this nav is in
src/app/components/site-nav.tsx there, and has to be changed by hand to match.

python3 tools/site_nav.py [--check]   (--check: exit 1 if a page is stale, change nothing)
"""
import glob, hashlib, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# page -> (the tab it belongs to, its languages: "both" | "one" | "app")
PAGES = {"index.html": (None, "both"), "demo/index.html": ("demo", "both"), "blog/index.html": ("blog", "one"),
         "404.html": (None, "one"), "vlogs/index.html": ("vlogs", "app")}
for p in sorted(glob.glob(os.path.join(ROOT, "blog/posts/*/index.html"))):
    PAGES[os.path.relpath(p, ROOT)] = ("blog", "one")
TEMPLATE = "blog/BLOG_TEMPLATE.md"   # new essays are copied from an essay, the template shows the same block

TABS = [("blog", "/blog/", "Writing", "文章"), ("demo", "/demo/", "Demos", "作品"), ("vlogs", "/vlogs/", "Vlogs", "视频"),
        ("weeks", "/weeks/", "Weeks", "周历")]
SECS = [("now", "/#now", "Now", "近况"), ("contact-sec", "/#contact-sec", "About", "关于"), ("work", "/#work", "Work", "工作")]
TT = ('<button class="tt" type="button" data-theme-toggle><svg class="tt-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">'
      '<circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor"/>'
      '</svg><span data-theme-label>Light</span></button>')


def ver(rel):
    return hashlib.md5(open(os.path.join(ROOT, rel), "rb").read()).hexdigest()[:8]


def nav(cur, langs):
    two = lambda en, zh: '<span lang="en">%s</span><span lang="zh-Hans">%s</span>' % (en, zh)
    tabs = "\n".join('      <a href="%s"%s>%s</a>' % (h, ' aria-current="page"' if k == cur else "", two(en, zh)) for k, h, en, zh in TABS)
    secs = "\n".join('      <a href="%s" data-sec="%s">%s</a>' % (h, k, two(en, zh)) for k, h, en, zh in SECS)
    off = ' data-off aria-hidden="true"' if langs == "one" else ""
    dis = ' disabled tabindex="-1"' if langs == "one" else ""
    lg = ('    <div class="lg" role="group" aria-label="Language / 语言"%s><button type="button" data-lang-set="en" lang="en"%s>EN</button>'
          '<button type="button" data-lang-set="zh" lang="zh-Hans"%s>中文</button></div>' % (off, dis, dis))
    return ("<!-- site-nav: written by tools/site_nav.py (the one template of the site nav); do not edit here -->\n"
            '<div class="snav-wrap"><header class="snav"%s>\n' % (' data-lang="app"' if langs == "app" else "") +
            '    <div class="brand">\n'
            '      <a class="yzy" href="/" aria-label="YZY — Yizhou Yu, home"><span class="y1">Y</span><span class="z">Z</span><span class="y2">Y</span></a>\n'
            '      <span class="who">%s</span>\n' % two("Yizhou Yu", "俞奕舟") +
            '    </div>\n'
            '    <nav class="cells" aria-label="Site">\n%s\n      <span class="nav-sep" aria-hidden="true"></span>\n%s\n    </nav>\n' % (tabs, secs) +
            lg + "\n    " + TT + "\n"
            "</header></div>\n"
            '<script src="/assets/nav.js?v=%s"></script>\n' % ver("assets/nav.js") +
            "<!-- /site-nav -->")


LANG = """<script>
  /* Language: ?lang= > localStorage 'demo.lang' (a choice made on this site) > the browser's. Runs before paint; without it the page is English. */
  (function () {
    var l = null, q = null, r = document.documentElement;
    try { q = (new URLSearchParams(location.search).get('lang') || '').toLowerCase(); } catch (e) {}
    if (/^(zh|cn)/.test(q)) l = 'zh'; else if (/^en/.test(q)) l = 'en';
    if (l) { try { localStorage.setItem('demo.lang', l); } catch (e) {} }
    if (!l) { try { l = localStorage.getItem('demo.lang'); } catch (e) {} }
    if (l !== 'zh' && l !== 'en') l = /^zh/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'zh' : 'en';
    r.className += ' js';
    r.setAttribute('data-title-en', document.title);
    if (l === 'zh') { r.lang = 'zh-Hans'; if (r.getAttribute('data-title-zh')) document.title = r.getAttribute('data-title-zh'); }
  })();
</script>"""


# the nav's words on /vlogs/ (its page loads only two weights of Archivo, and no Chinese font)
APP_FONTS = ('<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100,550;100,600;112,900&display=swap&text=%s" rel="stylesheet">\n'
             '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@500;700;900&display=swap&text=%s" rel="stylesheet">')


def app_fonts():
    import urllib.parse
    q = lambda t: urllib.parse.quote("".join(sorted(set(t))), safe="")
    en = "YZYizhou Yu" + "".join(t[2] for t in TABS + SECS) + "EN"
    zh = "俞奕舟" + "".join(t[3] for t in TABS + SECS) + "中文"
    return APP_FONTS % (q(en), q(zh))


def head(langs):
    out = ["<!-- site-head: written by tools/site_nav.py; do not edit here -->",
           '<link rel="stylesheet" href="/assets/nav.css?v=%s">' % ver("assets/nav.css")]
    if langs == "app":
        out.append(app_fonts())
    if langs == "both":
        out.append(LANG)
    out.append("<!-- /site-head -->")
    return "\n".join(out)


def block(s, tag, new, path):
    a, z = "<!-- %s" % tag, "<!-- /%s -->" % tag
    if a not in s or z not in s:
        raise SystemExit("%s: no <!-- %s --> ... <!-- /%s --> block" % (path, tag, tag))
    i, j = s.index(a), s.index(z) + len(z)
    return s[:i] + new + s[j:]


def render(rel, s):
    cur, langs = PAGES[rel]
    s = block(s, "site-nav", nav(cur, langs), rel)
    return with_head(s, head(langs), rel)


def with_head(s, new, rel):
    if "<!-- site-head" in s:
        return block(s, "site-head", new, rel)
    m = re.search(r'<link rel="stylesheet" href="(/assets/site\.css|style\.css)\?v=[^"]*">\n', s)
    if not m:
        raise SystemExit("%s: no stylesheet link to put the nav's head block after" % rel)
    return s[:m.end()] + new + "\n" + s[m.end():]


def main(check):
    stale = []
    items = list(PAGES)
    for rel in items:
        p = os.path.join(ROOT, rel)
        s = open(p, encoding="utf-8").read()
        n = render(rel, s)
        if n != s:
            stale.append(rel)
            if not check:
                open(p, "w", encoding="utf-8").write(n)
    t = os.path.join(ROOT, TEMPLATE)
    s = open(t, encoding="utf-8").read()
    n = with_head(block(s, "site-nav", nav("blog", "one"), TEMPLATE), head("one"), TEMPLATE)
    if n != s:
        stale.append(TEMPLATE)
        if not check:
            open(t, "w", encoding="utf-8").write(n)
    for rel in stale:
        print(("stale: " if check else "wrote: ") + rel)
    if check and stale:
        sys.exit(1)


if __name__ == "__main__":
    main("--check" in sys.argv)
