#!/usr/bin/env python3
"""Tell Bing and the other IndexNow engines which pages changed (Google does not take part).

  python3 tools/indexnow.py --since <rev> [--dry-run]     # pages changed since that git revision, or listed since then
  python3 tools/indexnow.py --all [folder] [--dry-run]    # every listed page, or those under a folder such as demo/acre

The pages are those in the sitemaps that robots.txt names, so a new part of the site needs its Sitemap line there and
nothing here. A page counts as changed when more than its ?v= stamps or its font subset differ: a new style sheet
re-stamps every page and changes none of them.

Run by .github/workflows/indexnow.yml after a push to master. It waits until GitHub Pages serves the new version, then
sends the public addresses to api.indexnow.org: nothing else, no account. The key is not a secret: IndexNow asks for it
in a public file at the root of the site (<key>.txt), which proves the sender controls the site. Standard library only.
Tests: python3 -m unittest tests/test_indexnow.py
"""
import argparse, json, os, re, subprocess, sys, time, urllib.error, urllib.request

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST, ORIGIN = "yizhouyu.dev", "https://yizhouyu.dev"
UA = {"User-Agent": "indexnow-ping/1.0"}


def key():
    ks = [f[:-4] for f in os.listdir(R) if re.fullmatch(r"[0-9a-f]{32}\.txt", f)]
    assert len(ks) == 1 and read(ks[0] + ".txt").strip() == ks[0].encode(), "one <key>.txt holding its own name must be at the root"
    return ks[0]


def read(path, rev=None):
    """A file of the repository, now or at a revision; b"" when it is not there."""
    if rev:
        return subprocess.run(["git", "show", f"{rev}:{path}"], cwd=R, capture_output=True).stdout
    try:
        with open(os.path.join(R, path), "rb") as f:
            return f.read()
    except (FileNotFoundError, IsADirectoryError):
        return b""


def file(path):
    return path[1:] + "index.html" if path.endswith("/") else path[1:]


def listed(rev=None):
    """The addresses in the sitemaps that robots.txt names, each once, without those this repository does not hold."""
    out = []
    for sm in re.findall(rf"^Sitemap:\s*{ORIGIN}/(\S+)", read("robots.txt", rev).decode(), re.M | re.I):
        xml = read(sm, rev).decode()
        if not xml and not rev:
            print("not in this repository, skipped:", sm)
        out += re.findall(rf"<loc>\s*{ORIGIN}(/[^<\s]*)\s*</loc>", xml)
    return [p for p in dict.fromkeys(out) if rev or read(file(p))]


def words(html):
    return re.sub(rb"([?&]v=)[\w.-]+|(&(?:amp;)?text=)[^\"'&]*", rb"\1\2", html)


def changed(rev):
    subprocess.run(["git", "rev-parse", "--verify", "--quiet", rev + "^{commit}"], cwd=R, check=True, stdout=subprocess.DEVNULL)
    diff = set(subprocess.run(["git", "diff", "--name-only", "-z", rev, "HEAD"], cwd=R, capture_output=True, text=True, check=True).stdout.split("\0"))
    before = set(listed(rev))
    return [p for p in listed() if p not in before or file(p) in diff and words(read(file(p))) != words(read(file(p), rev))]


def get(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
            return r.read()
    except (urllib.error.URLError, TimeoutError):
        return b""


def plain(html):
    """A page without what Cloudflare changes on the way: its own script before </body>, http:// links made https://, and
    the comments that keep it from hiding an email address, which it takes out."""
    return re.sub(rb"<!--/?email_off-->", b"", html.rpartition(b"</body>")[0].replace(b"http://", b"https://"))


def live(paths):
    """GitHub Pages publishes a commit as a whole, so one page in its new version is enough. A few are looked at: a later
    push may have changed one of them again, or Cloudflare may have touched one in a way plain() does not know."""
    for p in dict.fromkeys(paths[i * (len(paths) - 1) // 4] for i in range(5)):
        want = plain(read(file(p)))
        if want and plain(get(f"{ORIGIN}{p}?v={int(time.time())}")).startswith(want):
            return True
    return False


def main():
    a = argparse.ArgumentParser()
    g = a.add_mutually_exclusive_group(required=True)
    g.add_argument("--since")
    g.add_argument("--all", nargs="?", const="", metavar="FOLDER")
    a.add_argument("--dry-run", action="store_true")
    a = a.parse_args()
    under = "/" + (a.all or "").strip("/") + "/"
    paths = changed(a.since) if a.since is not None else [p for p in listed() if under == "//" or p.startswith(under)]
    k = key()
    print(len(paths), "page(s)")
    if not paths:
        if a.all:
            sys.exit(f"no listed page under {under}")
        return
    print("\n".join(ORIGIN + p for p in paths))
    if a.dry_run:
        return
    # the key file and the new version must be live before anyone is told to come and look
    for _ in range(40):
        if get(f"{ORIGIN}/{k}.txt").strip() == k.encode() and live(paths):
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


if __name__ == "__main__":
    main()
