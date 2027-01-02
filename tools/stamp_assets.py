#!/usr/bin/env python3
"""Cache-busting for the shared assets: run after editing assets/site.css, assets/site.js, assets/nav.css, assets/nav.js or assets/feedback.js.

1. Writes the hash of assets/feedback.js into every `/assets/feedback.js?v=` (assets/site.js, vlogs/app.js; /trip/ and
   /demo/visa/ load it without a version from their own sources).
2. Writes the hashes of assets/site.css, assets/site.js, assets/nav.css and assets/nav.js into every page that links them (all
   *.html, the blog template; nav.css and nav.js sit in the blocks that tools/site_nav.py writes, which computes the same hashes).
3. If vlogs/app.js changed, run `python3 tools/build_vlogs.py` afterwards so the vlog page's own stamps follow.

python3 tools/stamp_assets.py [--check]   (--check: exit 1 if anything is stale, change nothing)
"""
import hashlib, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {"node_modules", ".git", "weeks", "secret", "trip", ".wrangler"}

def h(rel):
    return hashlib.md5(open(os.path.join(ROOT, rel), "rb").read()).hexdigest()[:8]

def files():
    for d, dirs, fs in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in SKIP]
        for f in fs:
            if f.endswith(".html") or f == "BLOG_TEMPLATE.md" or (f == "app.js" and d.endswith("vlogs")) or (f == "site.js" and d.endswith("assets")):
                yield os.path.join(d, f)

def run(check):
    stale = []
    def sub(path, name, v):
        s = open(path, encoding="utf-8").read()
        n = re.sub(r"/assets/" + re.escape(name) + r"\?v=[0-9A-Za-z_]*", "/assets/" + name + "?v=" + v, s)
        if n != s:
            stale.append(os.path.relpath(path, ROOT))
            if not check:
                open(path, "w", encoding="utf-8").write(n)
    fb = h("assets/feedback.js")
    for p in files():
        sub(p, "feedback.js", fb)
    css, js, nv, nc = h("assets/site.css"), h("assets/site.js"), h("assets/nav.js"), h("assets/nav.css")  # after feedback.js went into site.js
    for p in files():
        sub(p, "site.css", css)
        sub(p, "site.js", js)
        sub(p, "nav.js", nv)
        sub(p, "nav.css", nc)
    return sorted(set(stale))

if __name__ == "__main__":
    check = "--check" in sys.argv
    stale = run(check)
    if check and stale:
        sys.exit("stale asset versions in: " + ", ".join(stale) + "\nrun python3 tools/stamp_assets.py")
    print(("stale: " if check else "stamped: ") + (", ".join(stale) or "nothing to change"))
