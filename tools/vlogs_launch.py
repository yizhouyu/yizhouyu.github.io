"""The switch that makes /vlogs/ public. Until the owner approves the page live, it is unlisted: noindex, not in sitemap.xml,
no link from the home page, and no /vlog/ redirect. Going public is these four changes together, and only them:

  python3 tools/vlogs_launch.py          # say which state the site is in (exit 0)
  python3 tools/vlogs_launch.py on       # make the page public: the four changes below, then the CJK font subsets
  python3 tools/vlogs_launch.py --root DIR on   # the same on another checkout (used by the test)

  1. vlogs/index.html   the <meta name="robots" content="noindex"> block between the launch:robots markers is removed
  2. sitemap.xml        https://yizhouyu.dev/vlogs/ is added after /trip/
  3. index.html         the Vlogs section gets a link to /vlogs/ under the link to /trip/
  4. vlog/index.html    a redirect page to /vlogs/ (like been/ and trips/ for /trip/)

Then commit the four files (and the font subsets the script refreshes) on their own, so the launch is one commit.
"""
import os, re, subprocess, sys

args = sys.argv[1:]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if "--root" in args:
    i = args.index("--root"); ROOT = os.path.abspath(args[i + 1]); del args[i:i + 2]
P = lambda *a: os.path.join(ROOT, *a)
read = lambda p: open(p, encoding="utf-8").read()
def write(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w", encoding="utf-8").write(s)

ROBOTS = re.compile(r"<!-- launch:robots[^>]*-->\n.*?<!-- /launch:robots -->\n", re.S)
SITEMAP_TRIP = "  <url><loc>https://yizhouyu.dev/trip/</loc>"
SITEMAP_LINE = "  <url><loc>https://yizhouyu.dev/vlogs/</loc><lastmod>%s</lastmod></url>\n"
HOME_TRIP = '<p class="sec-more" style="margin-top:12px"><a class="lnk" href="/trip/">'
HOME_LINE = '        <p class="sec-more" style="margin-top:12px"><a class="lnk" href="/vlogs/">Every episode on a map <span class="zh" lang="zh-Hans">旅行视频地图</span> →</a></p>\n'
REDIRECT = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>Travel vlog map</title>
<link rel="canonical" href="https://yizhouyu.dev/vlogs/">
<script>location.replace('/vlogs/' + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0; url=/vlogs/">
</head>
<body><p>This page is at <a href="/vlogs/">yizhouyu.dev/vlogs/</a>.</p></body>
</html>
"""

def state():
    return {
        "noindex": bool(ROBOTS.search(read(P("vlogs", "index.html")))),
        "sitemap": "https://yizhouyu.dev/vlogs/" in read(P("sitemap.xml")),
        "home link": 'href="/vlogs/"' in read(P("index.html")),
        "/vlog/ redirect": os.path.exists(P("vlog", "index.html")),
    }

def on():
    import datetime
    s = read(P("vlogs", "index.html"))
    if ROBOTS.search(s):
        write(P("vlogs", "index.html"), ROBOTS.sub("", s, count=1))
    s = read(P("sitemap.xml"))
    if "https://yizhouyu.dev/vlogs/" not in s:
        i = s.index(SITEMAP_TRIP); j = s.index("\n", i) + 1
        write(P("sitemap.xml"), s[:j] + SITEMAP_LINE % datetime.date.today().isoformat() + s[j:])
    s = read(P("index.html"))
    if 'href="/vlogs/"' not in s:
        i = s.index(HOME_TRIP); j = s.index("\n", i) + 1
        write(P("index.html"), s[:j] + HOME_LINE + s[j:])
    if not os.path.exists(P("vlog", "index.html")):
        write(P("vlog", "index.html"), REDIRECT)
    subprocess.run([sys.executable, P("tools", "cjk_subset.py")], cwd=ROOT, check=True)

if __name__ == "__main__":
    if args[:1] == ["on"]:
        on()
    st = state()
    for k, v in st.items():
        print("%-16s %s" % (k, v))
    pub = not st["noindex"] and st["sitemap"] and st["home link"] and st["/vlog/ redirect"]
    hidden = st["noindex"] and not st["sitemap"] and not st["home link"] and not st["/vlog/ redirect"]
    print("public" if pub else "unlisted" if hidden else "MIXED: some of the four changes are made, some are not")
    sys.exit(0 if pub or hidden else 1)
