"""Build the data of the vlog map at /vlogs/ from two files kept in this folder.

  tools/vlog_youtube.json   public facts about the channel's videos, as YouTube has them (titles, dates, length, playlists).
                            Written by --pull; committed, so the page can be rebuilt without signing in to YouTube.
  tools/vlog_places.json    where each travel vlog was filmed (kept by hand: one row per video, with the evidence).

  python3 tools/build_vlogs.py            # vlogs/episodes.js from the two files (no network)
  python3 tools/build_vlogs.py --pull     # first refresh vlog_youtube.json from YouTube, read-only, with the OAuth token of
                                          # ~/Desktop/youtube-manager (its venv runs the pull), or with YOUTUBE_API_KEY when
                                          # set (the hourly GitHub Action vlogs-refresh.yml); then build
  python3 tools/build_vlogs.py --check    # exit 1 if episodes.js is stale or a public travel vlog has no place

Which videos are on the map: public (privacyStatus public: private, unlisted and scheduled videos are never stored), in one of
the travel playlists (REGIONAL below), and not in the Shorts playlist. A video that qualifies but has no row in
vlog_places.json is placed by auto() (its title, YouTube's recording location, or its playlist's region) and printed as a
warning, with the row to confirm, until he says where it was filmed. A row whose video is no longer public (made private, deleted) is kept, so
the video comes back if it is made public again, and is left off the map meanwhile. PENDING holds both after build().

A new episode: python3 tools/vlog_sync.py (tools/VLOGS.md), which pulls, builds this and every other page that shows videos.
"""
import json, os, re, subprocess, sys, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YT = os.path.join(ROOT, "tools", "vlog_youtube.json")
PLACES = os.path.join(ROOT, "tools", "vlog_places.json")
OUT = os.path.join(ROOT, "vlogs", "episodes.js")
YM = os.path.expanduser("~/Desktop/youtube-manager")

SHORTS = "PLLqVh7Q9mERY"
# travel playlists, in the order the page lists them (west to east, then outside the US); zh / en are the page's own short names
REGIONAL = [
    ("PLH614kb8gz2I", "阿拉斯加", "Alaska"),
    ("PLI-LeDQoTS1E", "夏威夷", "Hawaii"),
    ("PLcz_DpnqfB9o", "西雅图·波特兰", "Seattle & Portland"),
    ("PLDGc-ufziWLg", "加州", "California"),
    ("PLQ2mgRpDUmrY", "美国西南", "The Southwest"),
    ("PLEA312DsdaQM", "科罗拉多", "Colorado"),
    ("PLEGANIJ4IkFc", "新墨西哥", "New Mexico"),
    ("PLDANEe7N_dAs", "德州", "Texas"),
    ("PLeM_dltYVHw8", "佛罗里达", "Florida"),
    ("PLRiAfpSsHcGg", "美东", "The East Coast"),
    ("PL4VdgmoPQDBArI79wOTRl3zeHZP918QNY", "纽约", "New York City"),
    ("PL4VdgmoPQDBBLh6G9UgJTHIvOfKMr0T_0", "滑雪", "Snowboarding"),
    ("PLONyvYxU0_O0", "加勒比海", "The Caribbean"),
    ("PLXLQByaYUN2Y", "墨西哥", "Mexico"),
    ("PLF-wsfoWAFfU", "危地马拉·伯利兹", "Guatemala & Belize"),
    ("PLKzEOy0WNb3o", "中国", "China"),
]

# the channel's other public playlists, which are not travel; a public playlist in neither list is a question for him (vlog_sync)
OTHER = {SHORTS, "PLWv1p7YBJUSg", "PL4VdgmoPQDBA8_nsvsFlys9w4iw4qnSF8", "PL4VdgmoPQDBA3dF5YVYK4TI7dLglsX8kt", "PL4VdgmoPQDBDYa88ejxKEY7Z5nyT5xZ-y"}

PULL = r'''
import json, sys
sys.path.insert(0, ".")
from src.auth.youtube_auth import YouTubeAuthenticator
yt = YouTubeAuthenticator().get_youtube_service()
ch = yt.channels().list(part="contentDetails,snippet", mine=True).execute()["items"][0]
def items(pid):
    out, tok = [], None
    while True:
        r = yt.playlistItems().list(part="contentDetails", playlistId=pid, maxResults=50, pageToken=tok).execute()
        out += [i["contentDetails"]["videoId"] for i in r["items"]]
        tok = r.get("nextPageToken")
        if not tok: return out
# The uploads list alone misses some videos (seen 2026-12-05: two public episodes that had been scheduled were not in it), so
# the ids are the union of the uploads list, every playlist, and a search of the channel's own videos; videos.list decides.
ids = items(ch["contentDetails"]["relatedPlaylists"]["uploads"])
pls, tok = [], None
while True:
    r = yt.playlists().list(part="snippet,status", mine=True, maxResults=50, pageToken=tok).execute()
    pls += r["items"]; tok = r.get("nextPageToken")
    if not tok: break
lists = [{"id": p["id"], "title": p["snippet"]["title"], "privacy": p["status"]["privacyStatus"], "videos": items(p["id"])} for p in pls]
for p in lists: ids += p["videos"]
tok = None
while True:
    r = yt.search().list(part="id", forMine=True, type="video", maxResults=50, pageToken=tok).execute()
    ids += [i["id"]["videoId"] for i in r["items"]]; tok = r.get("nextPageToken")
    if not tok: break
ids = list(dict.fromkeys(ids))
vids = []
for k in range(0, len(ids), 50):
    vids += yt.videos().list(part="snippet,status,contentDetails,recordingDetails,localizations", id=",".join(ids[k:k + 50])).execute()["items"]
vids = [v for v in vids if v["snippet"]["channelId"] == ch["id"]]
json.dump({"channel": {"id": ch["id"], "title": ch["snippet"]["title"]}, "videos": vids, "playlists": lists}, sys.stdout, ensure_ascii=False)
'''

def seconds(d):
    m = re.match(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", d)
    dd, h, mi, s = [int(x or 0) for x in m.groups()]
    return dd * 86400 + h * 3600 + mi * 60 + s

def pull():
    """Read-only: list the channel's uploads and playlists, keep the public ones (videos and playlists) in vlog_youtube.json.
    With YOUTUBE_API_KEY set (GitHub Actions) it reads the public API with that key (pull_public); otherwise it signs in with
    youtube-manager's token on this Mac. Both write the same file."""
    if os.environ.get("YOUTUBE_API_KEY"):
        raw = pull_public(os.environ["YOUTUBE_API_KEY"])
        save(raw, guard=True)
        return
    else:
        py = os.path.join(YM, "venv", "bin", "python")
        r = subprocess.run([py, "-c", PULL], cwd=YM, capture_output=True, text=True)
        if r.returncode:
            sys.exit("pull failed:\n" + r.stderr[-2000:])
        raw = json.loads(r.stdout)
    save(raw)

def pull_public(key=None, token=None):
    """The same pull with a plain API key (no sign-in), so GitHub Actions can run it: only public data is visible this way.
    The ids are the union of the uploads list, every public playlist, and every video the committed file already knows (in
    place of the search the signed-in pull adds); videos.list decides what is public. Exits on any error, writing nothing."""
    import urllib.request, urllib.parse, urllib.error
    def get(path, **q):
        if key:
            q["key"] = key
        req = urllib.request.Request("https://www.googleapis.com/youtube/v3/" + path + "?" + urllib.parse.urlencode(q))
        if token:
            req.add_header("Authorization", "Bearer " + token)
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except (urllib.error.URLError, OSError, ValueError) as e:
            body = e.read().decode("utf-8", "replace")[:500] if isinstance(e, urllib.error.HTTPError) else ""
            print("pull failed: %s %s" % (path, (str(e) + " " + body).replace(key or "\0", "<key>")), file=sys.stderr)
            # a key that is wrong or not allowed to read YouTube fails the GitHub Action (exit 3); quota or network only warn
            sys.exit(3 if "API_KEY" in body or "accessNotConfigured" in body or "SERVICE_DISABLED" in body else 1)
    def pages(path, **q):
        out, tok = [], None
        while True:
            r = get(path, maxResults=50, **(dict(q, pageToken=tok) if tok else q))
            out += r.get("items", [])
            tok = r.get("nextPageToken")
            if not tok:
                return out
    old = json.load(open(YT, encoding="utf-8")) if os.path.exists(YT) else {"videos": {}, "playlists": {}}
    cid = os.environ.get("YOUTUBE_CHANNEL_ID") or old["channel"]["id"]
    chs = get("channels", part="contentDetails,snippet", id=cid).get("items") or []
    if not chs:
        sys.exit("pull failed: channel %s not found" % cid)
    ch = chs[0]
    items = lambda pid: [i["contentDetails"]["videoId"] for i in pages("playlistItems", part="contentDetails", playlistId=pid)]
    ids = items(ch["contentDetails"]["relatedPlaylists"]["uploads"])
    pls = pages("playlists", part="snippet,status", channelId=cid)
    lists = [{"id": p["id"], "title": p["snippet"]["title"], "privacy": p["status"]["privacyStatus"], "videos": items(p["id"])} for p in pls]
    for p in lists:
        ids += p["videos"]
    ids += list(old["videos"]) + [v for p in old["playlists"].values() for v in p["videos"]]
    ids = list(dict.fromkeys(ids))
    vids = []
    for k in range(0, len(ids), 50):
        vids += get("videos", part="snippet,status,contentDetails,recordingDetails,localizations", id=",".join(ids[k:k + 50])).get("items", [])
    vids = [v for v in vids if v["snippet"]["channelId"] == cid]
    return {"channel": {"id": cid, "title": ch["snippet"]["title"]}, "videos": vids, "playlists": lists}

def save(raw, guard=False):
    videos = {}
    for v in raw["videos"]:
        st = v["status"]
        if st.get("privacyStatus") != "public":
            continue
        sn, rd = v["snippet"], v.get("recordingDetails") or {}
        loc = rd.get("location")
        loc_en = ((v.get("localizations") or {}).get("en") or {}).get("title", "")
        videos[v["id"]] = {
            "zh": sn["title"],
            "en": loc_en,
            "published": sn["publishedAt"],
            "recorded": (rd.get("recordingDate") or "")[:10],
            "seconds": seconds(v["contentDetails"]["duration"]),
            "place": rd.get("locationDescription", ""),
            "ll": [round(loc["latitude"], 4), round(loc["longitude"], 4)] if loc else None,
        }
    public = set(videos)
    if guard and os.path.exists(YT):
        # an unattended pull never takes more than a few videos off the site at once: that is a failed read, or for him to do
        gone = set(json.load(open(YT, encoding="utf-8"))["videos"]) - public
        if len(gone) > 5:
            print("pull refused: %d public videos would go at once (%s ...); nothing written. If that is right, pull on the Mac."
                  % (len(gone), ", ".join(sorted(gone)[:5])), file=sys.stderr)
            sys.exit(3)  # the GitHub Action fails on this one (he must look); a pull that cannot reach YouTube only warns
    playlists = {p["id"]: {"title": p["title"], "videos": [i for i in p["videos"] if i in public]} for p in raw["playlists"] if p["privacy"] == "public"}
    data = {"about": "Public facts about the YouTube channel's videos, written by tools/build_vlogs.py --pull (read-only). Only public videos and playlists. Do not edit by hand.",
            "channel": raw["channel"], "videos": dict(sorted(videos.items(), key=lambda kv: kv[1]["published"])), "playlists": playlists}
    with open(YT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("vlog_youtube.json:", len(videos), "public videos,", len(playlists), "playlists")

def english(title):
    """YouTube's English title, tidied for the page: the Chinese half of a "中文 | English" title and the [English Subtitles] tag go."""
    t = re.sub(r"\s*\[English Subtitles?\]\s*", " ", title).strip()
    if re.search(r"[㐀-鿿]", t) and " | " in t:
        t = " | ".join(p for p in t.split(" | ") if not re.search(r"[㐀-鿿]", p))
    return t.strip(" |")

def latin(title):
    """The English half of a Chinese title ("…｜Antigua Guatemala"), when YouTube has no English title; else empty."""
    parts = [p.strip() for p in re.split(r"[｜|]", title)]
    return next((p for p in parts[1:] if p and not re.search(r"[㐀-鿿]", p)), "")

PENDING = []  # after build(): episodes placed automatically (to confirm), rows whose video is not public now, unused stops

def area(pid, stops, rows, yt):
    """A stop for "somewhere in this playlist's region": the centre of the places of its confirmed episodes, named as the
    region (REGIONAL), in the country or state most of them are in. None for a playlist with no confirmed place yet."""
    ks = [k for v in yt["playlists"].get(pid, {}).get("videos", []) if v in rows for k in rows[v]["at"] if k in stops]
    if not ks:
        return None
    zh, en = next((z, e) for p, z, e in REGIONAL if p == pid)
    ins = [stops[k]["in"] for k in ks]
    lat = sum(stops[k]["ll"][0] for k in ks) / len(ks)
    lng = sum(stops[k]["ll"][1] for k in ks) / len(ks)
    return {"zh": zh, "en": en, "ll": [round(lat, 4), round(lng, 4)], "in": max(set(ins), key=ins.count)}

def km(a, b):
    import math
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    d = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(d))

def auto(v, pid, yt, stops, rows):
    """Where a new episode with no row yet goes, so it is on the map the day it is public. Not a guess: each step reads what
    the episode itself says, and the first that answers wins.
      1. title: the stops named in its Chinese or English title (zh, en or an alias in `names`), in the order named;
      2. YouTube Studio's recording location, when it is within 50 km of a stop;
      3. the playlist's region as a whole: one pin at the centre of its confirmed places, named as the region.
    Only stops of that region are considered (used by its confirmed episodes) and stops no confirmed episode uses yet (added
    ahead for coming episodes). Returns (stops, evidence), or (None, why) when nothing answers. His row always wins; the daily
    run still asks him to confirm, and his answer becomes the row."""
    x = yt["videos"][v]
    mine = {k for u in yt["playlists"].get(pid, {}).get("videos", []) if u in rows for k in rows[u]["at"]}
    used = {k for r in rows.values() for k in r["at"]}
    cand = [k for k in stops if k in mine or k not in used]
    title = x["zh"] + " | " + x["en"]
    low = title.lower()
    hit = []
    for k in cand:
        s = stops[k]
        pos = [low.find(n.lower()) for n in [s["zh"], s["en"]] + s.get("names", []) if len(n) >= 2]
        pos = [i for i in pos if i >= 0]
        if pos:
            hit.append((min(pos), k))
    if hit:
        ks = [k for _, k in sorted(hit)]
        return ks, "自动：标题提到 " + "、".join(stops[k]["zh"] for k in ks)
    if x.get("ll"):
        near = sorted((km(x["ll"], stops[k]["ll"]), k) for k in cand)
        if near and near[0][0] <= 50:
            return [near[0][1]], "自动：YouTube 拍摄地点 %s 离 %s %d km" % (x.get("place") or x["ll"], stops[near[0][1]]["zh"], near[0][0])
    if area(pid, stops, rows, yt):
        return ["area-" + pid], "自动：只知道在播放列表 %s 的范围里" % next(z for p, z, _ in REGIONAL if p == pid)
    return None, "no place: the playlist has no confirmed place yet, the title names none, YouTube has no recording location"

def build():
    yt = json.load(open(YT, encoding="utf-8"))
    pl = json.load(open(PLACES, encoding="utf-8"))
    stops, rows = dict(pl["stops"]), pl["videos"]
    shorts = set(yt["playlists"].get(SHORTS, {}).get("videos", []))
    region_of = {}
    for i, (pid, zh, en) in enumerate(REGIONAL):
        for v in yt["playlists"].get(pid, {}).get("videos", []):
            region_of.setdefault(v, i)
    travel = [v for v in yt["videos"] if v in region_of and v not in shorts]
    problems, PENDING[:] = [], []
    for v, r in rows.items():
        if v not in yt["videos"]:
            PENDING.append("row for %s, which is not a public video now (deleted, made private, or not yet pulled): left off the map" % v)
            continue
        if v not in travel:
            problems.append("row for %s, which is not in a travel playlist or is a Short" % v)
        for s in r["at"]:
            if s not in stops:
                problems.append("%s: unknown stop %s" % (v, s))
        if not r.get("why"):
            problems.append("%s: no evidence (why)" % v)
        if not (yt["videos"].get(v, {}).get("en") or r.get("en")):
            problems.append("%s: no English title (YouTube has none: write one in en)" % v)
        when = (yt["videos"].get(v, {}).get("recorded") or "")[:7] or r.get("when", "")
        if when and not re.match(r"^\d{4}-\d{2}$", when):
            problems.append("%s: bad month %s" % (v, when))
    if problems:
        sys.exit("\n".join(problems))
    # an episode with no row yet: placed by what it says itself (auto), and listed in PENDING for him to confirm
    placed = {}
    for v in travel:
        if v in rows:
            continue
        pid = REGIONAL[region_of[v]][0]
        at, why = auto(v, pid, yt, stops, rows)
        x = yt["videos"][v]
        if at is None:
            PENDING.append("no place for %s %s: left off the map (%s)" % (v, x["zh"], why))
            continue
        for k in at:
            if k.startswith("area-"):
                stops[k] = area(k[5:], stops, rows, yt)
        placed[v] = {"at": at, "why": why}
        PENDING.append("placed automatically, to confirm: %s %s -> %s (%s)\n  row to confirm: \"%s\": { \"at\": %s, \"why\": \"标题 …\" }"
                       % (v, x["zh"], ", ".join(at), why, v, json.dumps([k for k in at if not k.startswith("area-")] or ["<stop>"])))
    used = {s for r in rows.values() for s in r["at"]}
    for s in pl["stops"]:
        if s not in used:
            PENDING.append("stop %s has no confirmed episode yet" % s)
    eps = []
    for v in travel:
        r = rows.get(v) or placed.get(v)
        if not r:
            continue
        x = yt["videos"][v]
        e = {"id": v, "zh": x["zh"], "en": r.get("en") or english(x["en"]) or latin(x["zh"]) or x["zh"], "at": r["at"], "r": region_of[v], "s": x["seconds"]}
        when = (x["recorded"] or "")[:7] or r.get("when", "")
        if when:
            e["when"] = when
        if not x["en"] and r.get("en"):
            e["enMine"] = 1  # English title written for this page, not on YouTube
        if v in placed:
            e["auto"] = 1  # placed by build_vlogs.auto, not yet confirmed by him
        eps.append(e)
    eps.sort(key=lambda e: (e.get("when", ""), yt["videos"][e["id"]]["published"]), reverse=True)
    used_regions = sorted({e["r"] for e in eps})
    on_map = {s for e in eps for s in e["at"]}  # a stop whose only video is not public now is left out with it
    js = ("// Generated by tools/build_vlogs.py from tools/vlog_youtube.json and tools/vlog_places.json. Do not edit by hand.\n"
          "// EPISODES: newest trip first. at = stops (first is the main one), r = index into REGIONS, s = length in seconds,\n"
          "// when = month of filming ('YYYY-MM'; absent when unknown), auto = placed from its title, location or playlist, to confirm.\n"
          "export const STOPS = " + json.dumps({k: {"zh": s["zh"], "en": s["en"], "ll": s["ll"], "in": s["in"]} for k, s in stops.items() if k in on_map}, ensure_ascii=False) + ";\n"
          "export const REGIONS = " + json.dumps([{"id": REGIONAL[i][0], "zh": REGIONAL[i][1], "en": REGIONAL[i][2]} for i in range(len(REGIONAL))], ensure_ascii=False) + ";\n"
          "export const EPISODES = [\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in eps) + "\n];\n")
    return js, len(eps), len(used_regions)

def stamp():
    """Every reference between the page's own files carries ?v=<hash of that file>, so a new version is never mixed with an old one."""
    d = os.path.join(ROOT, "vlogs")
    files = ["episodes.js", "map.js", "track.js", "app.js", "style.css"]
    h = {}
    for f in files:  # in dependency order: a file's hash covers the stamps it carries
        p = os.path.join(d, f)
        s = open(p, encoding="utf-8").read()
        for g in h:
            s = re.sub(r"(\./|/vlogs/)?" + re.escape(g) + r"\?v=[0-9a-f]*", lambda m: (m.group(1) or "") + g + "?v=" + h[g], s)
        open(p, "w", encoding="utf-8").write(s)
        h[f] = hashlib.md5(s.encode()).hexdigest()[:8]
    p = os.path.join(d, "index.html")
    s = open(p, encoding="utf-8").read()
    for g in h:
        s = re.sub(re.escape(g) + r"\?v=[0-9a-f]*", g + "?v=" + h[g], s)
    open(p, "w", encoding="utf-8").write(s)

if __name__ == "__main__":
    if "--pull" in sys.argv:
        pull()
    js, n, nr = build()
    for w in PENDING:
        print("warning:", w)
    if "--check" in sys.argv:
        cur = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
        if cur != js:
            sys.exit("vlogs/episodes.js is stale: run python3 tools/build_vlogs.py")
        print("ok:", n, "episodes")
        sys.exit(0)
    open(OUT, "w", encoding="utf-8").write(js)
    stamp()
    print("vlogs/episodes.js:", n, "episodes in", nr, "playlists")
