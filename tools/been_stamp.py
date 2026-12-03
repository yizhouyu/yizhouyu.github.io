"""Stamp /been/ so a browser never runs a cached old script against new data. Run after ANY change under been/:

  python3 tools/been_stamp.py [folder]      # default folder: been
  python3 tools/been_stamp.py --check       # exit 1 if the stamp is stale

It puts one hash of all the page's files into every reference (?v=xxxxxxxx) in index.html and app.js.
"""
import hashlib, os, re, sys

args = [a for a in sys.argv[1:] if a != "--check"]
D = os.path.abspath(args[0]) if args else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "been")
FILES = ["index.html", "style.css", "app.js", "map.js", "geo.js", "i18n.js", "visited.js",
         "data/world.json", "data/places.json", "data/us-states.json", "data/cn-provinces.json"]
STAMP = re.compile(rb"\?v=[0-9a-f]{8}")
REFS = {  # file -> the references inside it that carry the stamp
    "index.html": [r'(href="style\.css)(?:\?v=[0-9a-f]{8})?(")', r'(src="app\.js)(?:\?v=[0-9a-f]{8})?(")'],
    "app.js": [r"(from '\./(?:visited|i18n|geo|map)\.js)(?:\?v=[0-9a-f]{8})?(')", r"('data/[a-z-]+\.json)(?:\?v=[0-9a-f]{8})?(')"],
}
h = hashlib.md5()
for f in FILES:
    h.update(STAMP.sub(b"", open(os.path.join(D, f), "rb").read()))
v = h.hexdigest()[:8]
stale = False
for f, pats in REFS.items():
    p = os.path.join(D, f)
    s = open(p, encoding="utf-8").read()
    new = s
    for pat in pats:
        new, n = re.subn(pat, lambda m: m.group(1) + "?v=" + v + m.group(2), new)
        assert n, (f, pat)
    if new != s:
        stale = True
        if "--check" not in sys.argv:
            open(p, "w", encoding="utf-8").write(new)
print(("STALE " if stale and "--check" in sys.argv else "stamp ") + v)
sys.exit(1 if stale and "--check" in sys.argv else 0)
