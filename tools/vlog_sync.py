"""Keep every place on the site that shows a YouTube video in step with the channel. One catalog, everything else generated.

The catalog (both files in tools/):
  vlog_youtube.json   public facts pulled from YouTube by build_vlogs.py --pull (titles, dates, length, playlists). Never by hand.
  vlog_places.json    what only a person can confirm: where each episode was filmed (stops) and, when it cannot be worked
                      out, which trip it belongs to. Also which playlists the home page shows as cards.

What is generated from it:
  vlogs/episodes.js                the vlog map /vlogs/ (build_vlogs.py)
  vlogs/<slug>/, vlogs/zh/<slug>/  a page per state or country with 2+ episodes, and their list and sitemap (build_vlogs.pages)
  index.html, the Vlogs section    playlist cards and chips between <!-- vlogs:home --> markers, the "N travel vlogs" counts (exact)
  the vlog links on /trip/         written into the rows of his own trips in scratch-map's visited.js (the template's code is
                                   not touched), then published here as usual with tools/sync_trip.py

  python3 tools/vlog_sync.py            # "同步视频": pull from YouTube, regenerate, write the /trip/ links, then check
  python3 tools/vlog_sync.py --offline  # the same from the committed pull (no network)
  python3 tools/vlog_sync.py --check    # change nothing; exit 1 on an error (CI runs this on every pull request)
  python3 tools/vlog_sync.py --plan     # change nothing: pull into a temporary file and print, as JSON, the new and gone videos,
                                        # the questions for him and what a sync would update (the daily YouTube follow-up)
  python3 tools/vlog_sync.py --site-only  # "更新视频地图": pull and regenerate this site only (/vlogs/, home page), no
                                        # /trip/ links, so scratch-map is not needed; then check. Run when he asks.
  add --scratch-map PATH to write /trip/ links into another checkout of scratch-map (default ~/Desktop/scratch-map)
  add --json for the list of open questions as JSON (the daily YouTube follow-up asks him these)

Which trip an episode belongs to: the `trip` of its row in vlog_places.json when set ("2026-11 GTM": the trip's `when` and a place
code of that row in visited.js; "" = not a trip, e.g. a weekend in New York where we live); otherwise the one trip in visited.js
whose place covers one of the episode's stops and whose months cover the month it was filmed. No trip or more than one: asked.

Errors (exit 1): a page shows a video or playlist that is not public on the channel; a generated file is out of date.
Warnings (exit 0): an episode with no place or no trip yet, a trip with episodes but no link on /trip/. They are questions for him,
never guesses.
"""
import glob, html, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_vlogs as bv  # noqa: E402
from visited_js import Visited  # noqa: E402

INDEX = os.path.join(ROOT, "index.html")
TRIP_JS = os.path.join(ROOT, "trip", "visited.js")
SCRATCH = os.path.expanduser("~/Desktop/scratch-map")
VID = r"[\w-]{11}"


def load(yt=None):
    yt = yt or json.load(open(bv.YT, encoding="utf-8"))
    pl = json.load(open(bv.PLACES, encoding="utf-8"))
    shorts = set(yt["playlists"].get(bv.SHORTS, {}).get("videos", []))
    regional = [p for p, _, _ in bv.REGIONAL]
    # an explainer (kind in its row) is not a travel vlog, in a playlist or not: never in the counts, no trip
    travel = [v for v in yt["videos"] if v not in shorts and not pl["videos"].get(v, {}).get("kind") and any(v in yt["playlists"].get(p, {}).get("videos", []) for p in regional)]
    return yt, pl, shorts, travel


def month(yt, pl, v):
    return (yt["videos"][v].get("recorded") or "")[:7] or pl["videos"].get(v, {}).get("when", "")


def trips(visited, yt, pl, travel):
    """{slot index: [episode ids]} and the questions: episodes whose trip is unknown or ambiguous."""
    per, ask = {}, []
    linked = {}  # an episode a row of visited.js already links to on its own (yt or from) belongs to that trip: he chose it
    for i, s in enumerate(visited.slots):
        val = visited.value(s)
        if val and val[0]:
            linked.setdefault(val[0], []).append(i)
    for v in travel:
        row = pl["videos"].get(v)
        if row is None:
            continue  # no place yet: asked by place()
        if v in linked and "trip" not in row:
            for i in linked[v]:
                per.setdefault(i, []).append(v)
            continue
        if "trip" in row:
            if row["trip"] == "":
                continue
            hits = visited.find(row["trip"])
            if len(hits) != 1:
                ask.append(dict(kind="trip", id=v, title=yt["videos"][v]["zh"], problem="trip %r matches %d rows of visited.js" % (row["trip"], len(hits))))
            else:
                per.setdefault(hits[0], []).append(v)
            continue
        m = month(yt, pl, v)
        codes = {pl["stops"][s]["in"] for s in row["at"] if s in pl["stops"]}
        cand = [i for i, s in enumerate(visited.slots)
                if s["when"] and m and set(s["codes"]) & codes and s["when"][:7] <= m <= (visited.row_to(s) or s["when"])[:7]]
        if len(cand) == 1:
            per.setdefault(cand[0], []).append(v)
        else:
            ask.append(dict(kind="trip", id=v, title=yt["videos"][v]["zh"], month=m, places=sorted(codes),
                            candidates=["%s %s" % (visited.slots[i]["when"], visited.slots[i]["codes"][0]) for i in cand],
                            problem="no trip in visited.js for these places that month" if not cand else "more than one trip fits"))
    return per, ask


def episodes():
    """{video id: "NNN - Project name"} from youtube-manager's records, read only: its publish log (sessions/STATE.md, the
    "· NNN · CHAIN DONE (verified): {...}" lines) and each Desktop project's publish_prep/youtube_ids.json. A hint for the
    question about a new episode's place; empty where youtube-manager is not on this machine (CI)."""
    ids = {}
    try:
        for line in open(os.path.join(bv.YM, "sessions", "STATE.md"), encoding="utf-8"):
            m = re.search(r"· (\d{2,4}) · CHAIN DONE[^{]*(\{.*\})", line)
            if m:
                with_long = re.search(r'"long": "(' + VID + ')"', m.group(2))
                if with_long:
                    ids[with_long.group(1)] = m.group(1)
    except OSError:
        pass
    for f in glob.glob(os.path.expanduser("~/Desktop/[0-9]* - */02 - Export/edit/publish_prep/youtube_ids.json")):
        try:
            v = json.load(open(f, encoding="utf-8")).get("long")
        except (OSError, ValueError):
            continue
        if v:
            ids[v] = f.split("/Desktop/")[1].split(" - ")[0]
    names = {d.split(" - ")[0]: os.path.basename(d) for d in glob.glob(os.path.expanduser("~/Desktop/[0-9]* - *"))}
    return {v: names.get(n, n) for v, n in ids.items()}


def places(yt, pl, travel):
    """A question per travel episode with no row: where was it filmed. `auto` is where the page shows it meanwhile
    (build_vlogs.auto: its title, YouTube's recording location, or its playlist's region) and why; his answer becomes the row."""
    eps = episodes() if any(v not in pl["videos"] for v in travel) else {}
    out = []
    for v in travel:
        if v in pl["videos"]:
            continue
        pid = next(p for p, _, _ in bv.REGIONAL if v in yt["playlists"].get(p, {}).get("videos", []))
        at, why = bv.auto(v, pid, yt, pl["stops"], pl["videos"])
        out.append(dict(kind="place", id=v, title=yt["videos"][v]["zh"], published=yt["videos"][v]["published"][:10], episode=eps.get(v, ""),
                        youtube_location=yt["videos"][v].get("place") or "", ll=yt["videos"][v].get("ll"), auto=at or [], auto_why=why,
                        playlists=[t for p, t in ((p, x["title"]) for p, x in yt["playlists"].items()) if v in yt["playlists"][p]["videos"]]))
    return out


def playlists(yt):
    """A public playlist that is neither travel (REGIONAL) nor known as not travel (OTHER): is it a trip? Its episodes are off
    /vlogs/ until it is in one of the two lists (the Guatemala & Belize playlist waited there in December 2026)."""
    known = {p for p, _, _ in bv.REGIONAL} | bv.OTHER
    return [dict(kind="playlist", id=p, title=x["title"], videos=len(x["videos"]),
                 problem="a new public playlist: add it to REGIONAL (travel) or OTHER in tools/build_vlogs.py")
            for p, x in yt["playlists"].items() if p not in known and x["videos"]]


# ---------- /trip/ ----------

def broken(visited, slot, yt, shorts):
    val = visited.value(slot)
    if not val:
        return False
    vid, pid, _ = val
    return bool((vid and (vid not in yt["videos"] or vid in shorts)) or (pid and pid not in yt["playlists"]) or not (vid or pid))


def fill(visited, vids, yt):
    """The link for a trip's episodes: one episode on its own; several in one regional playlist, that playlist opened at the
    first of them; otherwise the first episode."""
    if not vids:
        return None
    common = [p for p, _, en in bv.REGIONAL if all(v in yt["playlists"].get(p, {}).get("videos", []) for v in vids)]
    if len(vids) == 1 or not common:
        first = sorted(vids, key=lambda v: yt["videos"][v]["published"])[0]
        return "yt('%s')" % first
    order = yt["playlists"][common[0]]["videos"]
    first = sorted(vids, key=order.index)[0]
    en = next(e for p, _, e in bv.REGIONAL if p == common[0])
    return "from('%s', PL.%s)" % (first, visited.pl_key(common[0], en))


def trip_links(visited, yt, pl, shorts, travel, write):
    """Fill missing links, replace broken ones; a link that works is his choice and stays. Returns the changes made."""
    per, _ = trips(visited, yt, pl, travel)
    changes = []
    for i in range(len(visited.slots)):
        s = visited.slots[i]
        val, vids = visited.value(s), per.get(i, [])
        if val and not broken(visited, s, yt, shorts):
            continue
        if not val and not vids:
            continue
        new = fill(visited, vids, yt) if write else ("<link>" if vids else None)
        key = "%s %s" % (s["when"], s["codes"][0])
        changes.append((key, val[2] if val else None, new))
        if write:
            visited.set(i, new)
            per, _ = trips(visited, yt, pl, travel)  # spans moved
    return changes


# ---------- home page ----------

def home_block(yt, pl, travel):
    """The Vlogs section of the home page: both languages in the markup, one shown (html.soft, the EN / 中文 switch)."""
    names = {p: (zh, en) for p, zh, en in bv.REGIONAL}
    home = pl.get("home", {})
    cards = home.get("cards", [])
    hide = set(home.get("hide", []))
    shown = {c["playlist"] for c in cards}
    two = lambda en, zh: '<span lang="en">%s</span><span lang="zh-Hans">%s</span>' % (html.escape(en, quote=False), html.escape(zh or en, quote=False))
    li = []
    for c in cards:
        p = c["playlist"]
        zh, en = names[p]
        li.append('        <li><a href="https://www.youtube.com/playlist?list=%s"><div class="th"><img loading="lazy" src="https://i.ytimg.com/vi/%s/maxresdefault.jpg" alt=""></div>'
                  '<h3><span class="t">%s</span></h3><span class="k">%s</span></a></li>' % (p, c["cover"], two(en, zh), two("Playlist", "播放列表")))
    chips = ['<li><a class="chip" href="https://www.youtube.com/playlist?list=%s">%s</a></li>' % (p, two(names[p][1], names[p][0]))
             for p, _, _ in bv.REGIONAL if p not in shown and p not in hide and yt["playlists"].get(p, {}).get("videos")]
    # the links under the cards (home.links): the channel, /trip/, /vlogs/ ... in order, on one line; a page of this site gets " →",
    # an address elsewhere keeps its own "↗"
    links = []
    for l in home.get("links", []):
        arrow = " →" if l["href"].startswith("/") else ""
        links.append('<a class="lnk" href="%s">%s%s</a>' % (html.escape(l["href"]), two(l["en"], l.get("zh")), arrow))
    return ("<!-- vlogs:home: generated by tools/vlog_sync.py from tools/vlog_places.json (home) and the channel's playlists; do not edit by hand -->\n"
            '      <ul class="films">\n' + "\n".join(li) + "\n      </ul>\n"
            '      <ul class="chips places" aria-label="More playlists" data-zh-attr="aria-label" data-zh-aria-label="更多播放列表">' + "".join(chips) + "</ul>\n"
            '      <p class="more">' + "".join(links) + "</p>\n"
            "      <!-- /vlogs:home -->")


def count(travel):
    # the exact number, the same as the big number of /vlogs/ (his rule: every count of videos comes from the one catalog)
    return str(len(travel))


def home_page(page, yt, pl, travel):
    a, z = page.index("<!-- vlogs:home"), page.index("<!-- /vlogs:home -->") + len("<!-- /vlogs:home -->")
    page = page[:a] + home_block(yt, pl, travel) + page[z:]
    return re.sub(r"(<span[^>]*data-vlogs-count[^>]*>)[^<]*(</span>)", lambda m: m.group(1) + count(travel) + m.group(2), page)


# ---------- every video and playlist a page shows ----------

def references():
    """{(kind, id): [files]} for every YouTube video and playlist the site links to or shows."""
    files = [INDEX, os.path.join(ROOT, "404.html"), TRIP_JS, bv.OUT] + glob.glob(os.path.join(ROOT, "blog", "**", "index.html"), recursive=True) \
        + glob.glob(os.path.join(ROOT, "vlogs", "**", "index.html"), recursive=True)
    out = {}
    for f in files:
        if not os.path.exists(f):
            continue
        t = open(f, encoding="utf-8").read()
        rel = os.path.relpath(f, ROOT)
        vids = set(re.findall(r"(?:watch\?v=|/embed/|/shorts/|youtu\.be/|i\.ytimg\.com/vi/|yt\('|from\(')(" + VID + ")", t))
        if f == bv.OUT:
            vids |= set(re.findall(r'"id": ?"(' + VID + ')"', t))
        lists = set(re.findall(r"(?:[?&]list=|list\(')([\w-]{10,})", t))
        if f == bv.OUT:
            lists |= set(re.findall(r'"id": ?"(PL[\w-]+)"', t))
        for v in vids:
            out.setdefault(("video", v), []).append(rel)
        for p in lists:
            out.setdefault(("playlist", p), []).append(rel)
    return out


def check(yt, pl, shorts, travel, visited):
    errors, warnings = [], []
    for (kind, i), files in sorted(references().items()):
        ok = i in (yt["videos"] if kind == "video" else yt["playlists"])
        if not ok:
            errors.append("%s %s is shown on %s but is not public on the channel (private, deleted, or not pulled yet)" % (kind, i, ", ".join(sorted(set(files)))))
    try:
        js = bv.build()[0]  # an episode without a place is a question below, not an error
        if open(bv.OUT, encoding="utf-8").read() != js:
            errors.append("vlogs/episodes.js is out of date: run python3 tools/vlog_sync.py --offline")
        for rel in bv.stale_pages():  # the pages per state or country, their sitemap and the text in the About of /vlogs/
            errors.append("%s is out of date: run python3 tools/vlog_sync.py --offline" % rel)
        warnings += [w for w in bv.PENDING if w.startswith("row for")]
    except SystemExit as e:
        errors.append("build_vlogs.py: " + str(e))
    page = open(INDEX, encoding="utf-8").read()
    if "<!-- vlogs:home" not in page:
        errors.append("index.html has no <!-- vlogs:home --> block")
    elif home_page(page, yt, pl, travel) != page:
        errors.append("the Vlogs section of index.html is out of date: run python3 tools/vlog_sync.py --offline")
    for k, old, new in trip_links(visited, yt, pl, shorts, travel, write=False):
        (errors if old else warnings).append("/trip/ %s: %s" % (k, "link %s points to a video or playlist that is not public" % old if old else "has episodes but no vlog link"))
    asks = playlists(yt) + places(yt, pl, travel) + trips(visited, yt, pl, travel)[1]
    for q in asks:
        warnings.append("to confirm: %s %s %s (%s)" % (q["kind"], q["id"], q["title"], q.get("problem") or "no confirmed place; on the map at %s: %s" % (", ".join(q["auto"]) or "nowhere", q["auto_why"])))
    return errors, warnings, asks


# ---------- the command ----------

def scratch_checkout(path):
    def git(*a):
        return subprocess.run(["git", "-C", path] + list(a), capture_output=True, text=True)
    if git("status", "--porcelain").stdout.strip():
        sys.exit("uncommitted changes in %s: commit or put them aside first" % path)
    git("fetch", "-q", "origin")
    behind = git("rev-list", "--count", "HEAD..origin/main").stdout.strip()
    if behind not in ("", "0"):
        sys.exit("%s is %s commits behind origin/main: git -C %s pull --ff-only" % (path, behind, path))


def plan():
    """Read-only: pull from YouTube into a temporary file and say what a sync would do. No file in any repository changes."""
    import contextlib, io, tempfile
    committed = json.load(open(bv.YT, encoding="utf-8"))
    real, tmp = bv.YT, tempfile.mkdtemp()
    bv.YT = os.path.join(tmp, "vlog_youtube.json")
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            bv.pull()  # exits (non-zero, nothing written) when YouTube cannot be reached
        fresh = json.load(open(bv.YT, encoding="utf-8"))
    finally:
        bv.YT = real
    yt, pl, shorts, travel = load(fresh)
    errors, warnings, asks = check(yt, pl, shorts, travel, Visited(open(TRIP_JS, encoding="utf-8").read()))
    old, now = set(committed["videos"]), set(fresh["videos"])
    changed = [v for v in now & old if committed["videos"][v] != fresh["videos"][v]]
    return dict(
        new=[dict(id=v, title=fresh["videos"][v]["zh"], travel=v in travel) for v in fresh["videos"] if v not in old],
        gone=[dict(id=v, title=committed["videos"][v]["zh"]) for v in committed["videos"] if v not in now],
        changed=changed,
        questions=asks,
        to_update=[e for e in errors],
    )


def main(argv):
    as_json = "--json" in argv
    if "--plan" in argv:
        p = plan()
        print(json.dumps(p, ensure_ascii=False, indent=1))
        return 0
    if "--check" in argv:
        yt, pl, shorts, travel = load()
        errors, warnings, asks = check(yt, pl, shorts, travel, Visited(open(TRIP_JS, encoding="utf-8").read()))
        if as_json:
            print(json.dumps(dict(errors=errors, warnings=warnings, questions=asks), ensure_ascii=False, indent=1))
        else:
            gh = os.environ.get("GITHUB_ACTIONS") == "true"  # shown as annotations on the pull request
            for w in warnings:
                print("::warning::" + w if gh else "warning: " + w)
            for e in errors:
                print("::error::" + e if gh else "error: " + e)
            print("%d episodes; %d errors, %d warnings" % (len(travel), len(errors), len(warnings)))
        return 1 if errors else 0
    if "--offline" not in argv:
        bv.pull()  # exits without touching a file when YouTube cannot be reached
    yt, pl, shorts, travel = load()
    # /vlogs/: an episode with no place yet stays off the map until he says where it was filmed
    js, n, nr = bv.build()
    if open(bv.OUT, encoding="utf-8").read() != js:
        open(bv.OUT, "w", encoding="utf-8").write(js)
        bv.stamp()
    print("vlogs/episodes.js:", n, "episodes in", nr, "playlists")
    print("vlogs/ pages per state or country:", bv.write_pages())
    # home page
    page = open(INDEX, encoding="utf-8").read()
    new = home_page(page, yt, pl, travel)
    if new != page:
        open(INDEX, "w", encoding="utf-8").write(new)
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "cjk_subset.py")], check=True)
        print("index.html: Vlogs section updated")
    # /trip/: write into his rows in scratch-map (not with --site-only: that is the full sync's job)
    path = argv[argv.index("--scratch-map") + 1] if "--scratch-map" in argv else SCRATCH
    vjs = os.path.join(path, "visited.js")
    visited = Visited(open(vjs, encoding="utf-8").read()) if "--site-only" not in argv else None
    if visited and trip_links(visited, yt, pl, shorts, travel, write=False):
        scratch_checkout(path)
        visited = Visited(open(vjs, encoding="utf-8").read())
        changes = trip_links(visited, yt, pl, shorts, travel, write=True)
        open(vjs, "w", encoding="utf-8").write(visited.text)
        for k, old, new in changes:
            print("/trip/ %s: %s -> %s" % (k, old or "(none)", new or "(removed)"))
        print("visited.js changed in %s: commit it there (branch + pull request), then here: python3 tools/sync_trip.py %s" % (path, path))
    errors, warnings, asks = check(yt, pl, shorts, travel, Visited(open(TRIP_JS, encoding="utf-8").read()))
    if as_json:
        print(json.dumps(dict(errors=errors, warnings=warnings, questions=asks), ensure_ascii=False, indent=1))
    else:
        for w in warnings:
            print("warning:", w)
        for e in errors:
            print("error:", e)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
