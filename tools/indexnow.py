#!/usr/bin/env python3
"""Tell Bing and the other IndexNow engines which visa and plane-seat pages changed (Google does not take part).

  python3 tools/indexnow.py --since <rev> [--dry-run]   # pages whose index.html differs from that git revision
  python3 tools/indexnow.py --all [--dry-run]           # every page in the sitemaps of demo/visa/ and demo/seat/, and their main pages

Run by .github/workflows/indexnow.yml after a push to master. It waits until GitHub Pages serves the new version, then
sends the public addresses to api.indexnow.org: nothing else, no account. The key is not a secret: IndexNow asks for it
in a public file at the root of the site (<key>.txt), which proves the sender controls the site.
Only addresses in demo/visa/sitemap.xml and demo/seat/sitemap.xml (and those two main pages) are ever sent. Standard library only.
"""
import argparse, json, os, re, subprocess, sys, time, urllib.error, urllib.request

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST, ORIGIN, FOLDERS = "yizhouyu.dev", "https://yizhouyu.dev", ("demo/visa", "demo/seat")
UA = {"User-Agent": "indexnow-ping/1.0"}


def key():
    ks = [f[:-4] for f in os.listdir(R) if re.fullmatch(r"[0-9a-f]{32}\.txt", f)]
    assert len(ks) == 1 and open(os.path.join(R, ks[0] + ".txt")).read().strip() == ks[0], "one <key>.txt holding its own name must be at the root"
    return ks[0]


def listed():
    out = []
    for d in FOLDERS:
        sm = open(os.path.join(R, d, "sitemap.xml"), encoding="utf-8").read()
        out += [f"/{d}/"] + re.findall(rf"<loc>https://yizhouyu\.dev(/{d}/[^<]*)</loc>", sm)
    return out


def changed(rev):
    out = subprocess.run(["git", "diff", "--name-only", rev, "HEAD", "--", *FOLDERS], cwd=R, capture_output=True, text=True, check=True).stdout.split()
    ds = {"/" + f[: -len("index.html")] for f in out if f.endswith("/index.html")}
    return [u for u in listed() if u in ds]


def get(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
            return r.read()
    except (urllib.error.URLError, TimeoutError):
        return b""


def plain(html):
    """A page without what Cloudflare changes on the way: its own script before </body>, and http:// links made https://."""
    return html.rpartition(b"</body>")[0].replace(b"http://", b"https://")


def main():
    a = argparse.ArgumentParser()
    g = a.add_mutually_exclusive_group(required=True)
    g.add_argument("--since")
    g.add_argument("--all", action="store_true")
    a.add_argument("--dry-run", action="store_true")
    a = a.parse_args()
    k, paths = key(), listed() if a.all else changed(a.since)
    print(len(paths), "page(s)")
    if not paths:
        return
    if a.dry_run:
        print("\n".join(ORIGIN + p for p in paths))
        return
    # the key file and the last page must be live before anyone is told to come and look
    last = os.path.join(R, paths[-1].strip("/"), "index.html")
    want = plain(open(last, "rb").read())
    assert want, "no </body> in " + last
    for _ in range(40):
        if get(f"{ORIGIN}/{k}.txt").strip() == k.encode() and plain(get(f"{ORIGIN}{paths[-1]}?v={int(time.time())}")).startswith(want):
            break
        time.sleep(15)
    else:
        sys.exit("the new version did not appear on the site within 10 minutes; nothing sent")
    body = json.dumps({"host": HOST, "key": k, "keyLocation": f"{ORIGIN}/{k}.txt", "urlList": [ORIGIN + p for p in paths]}).encode()
    rq = urllib.request.Request("https://api.indexnow.org/indexnow", data=body, headers={**UA, "Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            print("IndexNow answered", r.status)  # 200 = taken, 202 = taken, key still being checked
    except urllib.error.HTTPError as e:
        sys.exit(f"IndexNow answered {e.code}: {e.read()[:300]!r}")


main()
