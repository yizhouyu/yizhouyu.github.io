"""Build the data of the vlog map at /vlogs/ from two files kept in this folder.

  tools/vlog_youtube.json   public facts about the channel's videos, as YouTube has them (titles, dates, length, playlists).
                            Written by --pull; committed, so the page can be rebuilt without signing in to YouTube.
  tools/vlog_places.json    where each travel vlog was filmed (kept by hand: one row per video, with the evidence).

  python3 tools/build_vlogs.py            # vlogs/episodes.js from the two files (no network)
  python3 tools/build_vlogs.py --pull     # first refresh vlog_youtube.json from YouTube, read-only, with the OAuth token of
                                          # ~/Desktop/youtube-manager (its venv runs the pull); then build
  python3 tools/build_vlogs.py --check    # exit 1 if episodes.js is stale or a public travel vlog has no place

Which videos are on the map: public (privacyStatus public: private, unlisted and scheduled videos are never stored), in one of
the travel playlists (REGIONAL below), and not in the Shorts playlist. A video that qualifies but has no row in
vlog_places.json stays off the map and is printed (a warning, with a suggested row taken from the recording location set in
YouTube Studio) until he says where it was filmed. A row whose video is no longer public (made private, deleted) is kept, so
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
    ("PLKzEOy0WNb3o", "中国", "China"),
]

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
    """Read-only: list the channel's uploads and playlists, keep the public ones (videos and playlists) in vlog_youtube.json."""
    py = os.path.join(YM, "venv", "bin", "python")
    r = subprocess.run([py, "-c", PULL], cwd=YM, capture_output=True, text=True)
    if r.returncode:
        sys.exit("pull failed:\n" + r.stderr[-2000:])
    raw = json.loads(r.stdout)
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

PENDING = []  # after build(): what is left off the map until he answers (no place yet) or the video is public again

def build():
    yt = json.load(open(YT, encoding="utf-8"))
    pl = json.load(open(PLACES, encoding="utf-8"))
    stops, rows = pl["stops"], pl["videos"]
    shorts = set(yt["playlists"].get(SHORTS, {}).get("videos", []))
    region_of = {}
    for i, (pid, zh, en) in enumerate(REGIONAL):
        for v in yt["playlists"].get(pid, {}).get("videos", []):
            region_of.setdefault(v, i)
    travel = [v for v in yt["videos"] if v in region_of and v not in shorts]
    missing = [v for v in travel if v not in rows]
    problems, PENDING[:] = [], []
    for v in missing:
        x = yt["videos"][v]
        PENDING.append("no place for %s %s (YouTube recording location: %s %s)\n  suggested row: \"%s\": { \"at\": [\"<stop>\"], \"why\": \"标题 …；YouTube 拍摄地点 %s\" }"
                        % (v, x["zh"], x["place"] or "-", x["ll"] or "", v, x["place"] or "-"))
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
    used = {s for r in rows.values() for s in r["at"]}
    for s in stops:
        if s not in used:
            problems.append("stop %s has no video" % s)
    if problems:
        sys.exit("\n".join(problems))
    eps = []
    for v in travel:
        if v not in rows:
            continue
        x, r = yt["videos"][v], rows[v]
        e = {"id": v, "zh": x["zh"], "en": r.get("en") or english(x["en"]), "at": r["at"], "r": region_of[v], "s": x["seconds"]}
        when = (x["recorded"] or "")[:7] or r.get("when", "")
        if when:
            e["when"] = when
        if not x["en"]:
            e["enMine"] = 1  # English title written for this page, not on YouTube
        eps.append(e)
    eps.sort(key=lambda e: (e.get("when", ""), yt["videos"][e["id"]]["published"]), reverse=True)
    used_regions = sorted({e["r"] for e in eps})
    on_map = {s for e in eps for s in e["at"]}  # a stop whose only video is not public now is left out with it
    js = ("// Generated by tools/build_vlogs.py from tools/vlog_youtube.json and tools/vlog_places.json. Do not edit by hand.\n"
          "// EPISODES: newest trip first. at = stops (first is the main one), r = index into REGIONS, s = length in seconds,\n"
          "// when = month of filming ('YYYY-MM'; absent when unknown).\n"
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
