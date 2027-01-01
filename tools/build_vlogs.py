"""Build the data of the vlog map at /vlogs/ from two files kept in this folder.

  tools/vlog_youtube.json   public facts about the channel's videos, as YouTube has them (titles, dates, length, playlists).
                            Written by --pull; committed, so the page can be rebuilt without signing in to YouTube.
  tools/vlog_places.json    where each travel vlog was filmed (kept by hand: one row per video, with the evidence).

  python3 tools/build_vlogs.py            # vlogs/episodes.js from the two files (no network)
  python3 tools/build_vlogs.py --pull     # first refresh vlog_youtube.json from YouTube, read-only, with the OAuth token of
                                          # ~/Desktop/youtube-manager (its venv runs the pull); then build
  python3 tools/build_vlogs.py --check    # exit 1 if episodes.js or a page made from it (pages() below) is stale

Also writes, from the same episodes, the static pages per state or country (vlogs/<slug>/, vlogs/zh/<slug>/, vlogs/places/,
vlogs/sitemap.xml) and the text for crawlers in the About dialog of vlogs/index.html: see pages().

Which videos are on the map: public (privacyStatus public: private, unlisted and scheduled videos are never stored), in one of
the travel playlists (REGIONAL below), and not in the Shorts playlist. Also the explainers: a row with kind "explainer" and a
region, in no playlist, pinned in the country it is about, marked as such and never counted as a travel vlog. A video that qualifies but has no row in
vlog_places.json is placed by auto() (its title, YouTube's recording location, or its playlist's region) and printed as a
warning, with the row to confirm, until he says where it was filmed. A row whose video is no longer public (made private, deleted) is kept, so
the video comes back if it is made public again, and is left off the map meanwhile. PENDING holds both after build().

A new episode: python3 tools/vlog_sync.py (tools/VLOGS.md), which pulls, builds this and every other page that shows videos.
"""
import glob, hashlib, json, os, re, subprocess, sys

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
    # no playlist yet: only the explainer about it (its row says region "CRI"). When the region gets a public playlist, put the
    # playlist's id here and in that row. Last, so that the region numbers in shared links (?r=) stay as they are.
    ("CRI", "哥斯达黎加", "Costa Rica"),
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
    """Read-only: list the channel's uploads and playlists with youtube-manager's sign-in on this Mac (its venv runs PULL; no
    token is read or copied here), keep the public ones (videos and playlists) in vlog_youtube.json. Exits on any error,
    writing nothing."""
    py = os.path.join(YM, "venv", "bin", "python")
    r = subprocess.run([py, "-c", PULL], cwd=YM, capture_output=True, text=True)
    if r.returncode:
        sys.exit("pull failed:\n" + r.stderr[-2000:])
    save(json.loads(r.stdout))

def save(raw):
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

def latin(title):
    """The English half of a Chinese title ("…｜Antigua Guatemala"), when YouTube has no English title; else empty."""
    parts = [p.strip() for p in re.split(r"[｜|]", title)]
    return next((p for p in parts[1:] if p and not re.search(r"[㐀-鿿]", p)), "")

LAST = {}  # after build(): the episodes on the map (newest first), their stops and the catalog, for pages()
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
    explainers = [v for v, r in rows.items() if r.get("kind") == "explainer" and v in yt["videos"]]
    travel = [v for v in yt["videos"] if v in region_of and v not in shorts and v not in explainers]
    problems, PENDING[:] = [], []
    for v, r in rows.items():
        if v not in yt["videos"]:
            PENDING.append("row for %s, which is not a public video now (deleted, made private, or not yet pulled): left off the map" % v)
            continue
        if v in explainers:
            region_of[v] = next((i for i, (pid, _, _) in enumerate(REGIONAL) if pid == r.get("region")), None)
            if region_of[v] is None:
                problems.append("%s: unknown region %s" % (v, r.get("region")))
        elif v not in travel:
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
    for v in travel + explainers:
        r = rows.get(v) or placed.get(v)
        if not r:
            continue
        x = yt["videos"][v]
        e = {"id": v, "zh": x["zh"], "en": r.get("en") or english(x["en"]) or latin(x["zh"]) or x["zh"], "at": r["at"], "r": region_of[v], "s": x["seconds"]}
        when = (x["recorded"] or "")[:7] or r.get("when", "")
        if v in explainers:
            e["kind"], when = "explainer", x["published"][:7]  # not filmed there: the month it came out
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
    vlogs = [e for e in eps if "kind" not in e]  # for pages(): the same travel vlogs, so the two never differ (they say "filmed in")
    LAST.update(eps=vlogs, stops={k: stops[k] for k in {s for e in vlogs for s in e["at"]}}, yt=yt)
    js = ("// Generated by tools/build_vlogs.py from tools/vlog_youtube.json and tools/vlog_places.json. Do not edit by hand.\n"
          "// EPISODES: newest trip first. at = stops (first is the main one), r = index into REGIONS, s = length in seconds,\n"
          "// when = month of filming ('YYYY-MM'; absent when unknown), auto = placed from its title, location or playlist, to confirm.\n"
          "// kind = 'explainer': not a travel vlog; at = the country it is about, when = the month it was published.\n"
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

# ---------- static pages for search engines: one per state or country (SEO plan P2-1, 2026-12-14) ----------
# Generated with episodes.js from the same episodes (LAST), so a new episode reaches its state's page with the same command and
# there is no second copy of the data. Written by build_vlogs.py (and vlog_sync.py); --check fails when one is out of date.
#   vlogs/<slug>/index.html, vlogs/zh/<slug>/index.html   a state or country with PAGE_MIN+ episodes, English and Chinese
#   vlogs/places/index.html, vlogs/zh/places/index.html    the list of those pages
#   vlogs/sitemap.xml                                      all of them (robots.txt points to it)
#   vlogs/index.html, between <!-- vlogs:static --> markers  a short text inside the About dialog for crawlers that run no
#                                                          JavaScript (the dialog is closed, so nothing on the page moves; the
#                                                          map replaces it with its own About when it is opened)
# Names of states and countries are the ones /trip/ uses (trip/data/). The English pages have no Chinese but the language link.
import html as _html

SITE = "https://yizhouyu.dev"
PAGE_MIN = 2
GEN = "<!-- Generated by tools/build_vlogs.py from the video catalog. Do not edit by hand. -->"
FONT_URL = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100,700;112,900&display=swap&text=ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789%20%2F%25%26%27%3F.%2C-%C2%B7"
CHANNEL_URL = "https://www.youtube.com/@yizhou8888"
MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
W = {
    "en": dict(
        html="en", og="en_US", other="zh", map="Vlog map", hub="By state and country", site="yizhouyu.dev",
        hub_title="Travel vlogs by state and country", tail=" · Yizhou Yu", switch="中文", switch_lang="zh-Hans",
        eps=lambda n: "1 episode" if n == 1 else "%d episodes" % n, places=lambda n: "1 place" if n == 1 else "%d places" % n,
        month=lambda w: "%s %s" % (MON[int(w[5:]) - 1], w[:4]), minutes=lambda s: "%d min" % max(1, round(s / 60)),
        sep=", ", also="Also filmed in", on_map="On the map", show_map="Show on the map",
        title=lambda a, n, p: "%s travel vlogs: %s in %s" % (a, W["en"]["eps"](n), W["en"]["places"](p)),
        h1=lambda a: "%s travel vlogs" % a,
        lede=lambda a, n, p, r: "%s from my YouTube channel, filmed in %s in %s%s. Every title opens the video on YouTube." % (
            W["en"]["eps"](n).replace("episode", "travel vlog"), W["en"]["places"](p), a, ", " + r if r else ""),
        span=lambda a, b: "in " + W["en"]["month"](a) if a == b else "from %s to %s" % (W["en"]["month"](a), W["en"]["month"](b)),
        desc=lambda a, n, names, more: "%s filmed in %s: %s%s. Each with the month it was filmed, its length and a link to YouTube." % (
            W["en"]["eps"](n).replace("episode", "travel vlog"), a, ", ".join(names), " and %d more %s" % (more, "place" if more == 1 else "places") if more else ""),
        trip=lambda a: "%s on Where we've been" % a, visa=lambda a: "Visa rules for %s: Chinese passport, US visa, green card" % a,
        others="More states and countries", us="United States", abroad="Outside the United States",
        hub_lede=lambda n, p, k: "%d travel vlogs from my YouTube channel, filmed in %d places. Each state or country with two or more episodes has a page; the rest are on the map." % (n, p),
        hub_desc=lambda n, k: "%d travel vlogs from my YouTube channel, by state and country: %d pages, each listing the episodes filmed there with the place, the month and a link to YouTube." % (n, k),
        more_maps="More maps", maps=[("/vlogs/?lang=en", "Vlog map"), ("/trip/?lang=en", "Where we've been"), ("/demo/visa/?lang=en", "Visa map")],
        channel="All videos: my YouTube channel", colon=": ", lang_q="en",
    ),
    "zh": dict(
        html="zh-Hans", og="zh_CN", other="en", map="旅行视频地图", hub="按州和国家看", site="yizhouyu.dev",
        hub_title="按州和国家看旅行视频", tail=" · Yizhou的一周", switch="EN", switch_lang="en",
        eps=lambda n: "%d 集" % n, places=lambda n: "%d 个地方" % n,
        month=lambda w: "%d 年 %d 月" % (int(w[:4]), int(w[5:])), minutes=lambda s: "%d 分钟" % max(1, round(s / 60)),
        sep="、", also="也去了", on_map="在地图上看", show_map="在地图上看",
        title=lambda a, n, p: "%s旅行视频：%s拍的 %d 集" % (a, W["zh"]["places"](p), n),
        h1=lambda a: "%s旅行视频" % a,
        lede=lambda a, n, p, r: "YouTube 频道「Yizhou的一周」在%s %s拍的 %d 集旅行视频%s。点标题在 YouTube 上看。" % (a, W["zh"]["places"](p), n, "，" + r if r else ""),
        span=lambda a, b: W["zh"]["month"](a) if a == b else "%s到 %s" % (W["zh"]["month"](a), W["zh"]["month"](b)),
        desc=lambda a, n, names, more: "在%s拍的 %d 集旅行视频：%s%s。每集写着拍摄的地方、月份和时长，点开在 YouTube 上看。" % (
            a, n, "、".join(names), "等 %d 个地方" % (len(names) + more) if more else ""),
        trip=lambda a: "「我们去过的地方」上的%s" % a, visa=lambda a: "去%s的签证规定：中国护照、美签、绿卡" % a,
        others="其他州和国家", us="美国", abroad="美国以外",
        hub_lede=lambda n, p, k: "YouTube 频道「Yizhou的一周」的 %d 集旅行视频，在 %d 个地方拍的。拍过两集以上的州和国家各有一页，其余的在地图上看。" % (n, p),
        hub_desc=lambda n, k: "YouTube 频道「Yizhou的一周」的 %d 集旅行视频，按州和国家分成 %d 页：每页列出在那里拍的每一集，写着地方、月份和时长，点开在 YouTube 上看。" % (n, k),
        more_maps="更多地图", maps=[("/vlogs/?lang=zh", "旅行视频地图"), ("/trip/?lang=zh", "我们去过的地方"), ("/demo/visa/?lang=zh", "护照地图")],
        channel="全部视频：YouTube 频道「Yizhou的一周」", colon="：", lang_q="zh",
    ),
}
HUB = "places"
THE = {"VIR", "US-DC"}  # in an English sentence: "in the U.S. Virgin Islands"


def _e(s):
    return _html.escape(str(s), quote=True)


def _ld(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def _hash(rel):
    return hashlib.md5(open(os.path.join(ROOT, rel), "rb").read()).hexdigest()[:8]


def lands():
    """{code: {zh, en}} for every state and country, as /trip/ names them."""
    out = {p["id"]: {"zh": p["zh"], "en": p["en"]} for p in json.load(open(os.path.join(ROOT, "trip", "data", "places.json"), encoding="utf-8"))}
    for s in json.load(open(os.path.join(ROOT, "trip", "data", "us-states.json"), encoding="utf-8"))["states"]:
        out[s["id"]] = {"zh": s["zh"], "en": s["en"]}
    return out


def land_of(code):
    """The state or country of a stop: a US state or territory keeps its own code, a Chinese province is China."""
    return "CHN" if code.startswith("CN-") else code


def slug(en):
    return re.sub(r"[^a-z0-9]+", "-", en.lower().replace(".", "")).strip("-")


def in_us(code):
    return code.startswith("US-") or code in ("PRI", "VIR")


def areas():
    """The states and countries that get a page, most episodes first: [{code, slug, zh, en, eps, places, main}]."""
    eps, stops, names = LAST["eps"], LAST["stops"], lands()
    by = {}
    for e in eps:
        for a in dict.fromkeys(land_of(stops[k]["in"]) for k in e["at"]):
            by.setdefault(a, []).append(e)
    out = []
    for a, es in by.items():
        if len(es) < PAGE_MIN:
            continue
        here = [k for e in es for k in e["at"] if land_of(stops[k]["in"]) == a]
        out.append(dict(code=a, slug=slug(names[a]["en"]), zh=names[a]["zh"], en=names[a]["en"], eps=es, places=list(dict.fromkeys(here)),
                        last=max(LAST["yt"]["videos"][e["id"]]["published"][:10] for e in es)))
    out.sort(key=lambda x: (-len(x["eps"]), x["en"]))
    slugs = [x["slug"] for x in out] + [HUB]
    assert len(slugs) == len(set(slugs)), "two pages with one address: %s" % slugs
    return out


def _url(lang, page):
    return "/vlogs/" + ("zh/" if lang == "zh" else "") + page + "/"


# ?notrack=1: stop Cloudflare's injected visitor beacon (the same snippet is on every page of the site)
NOTRACK = r'''<script>/* ?notrack=1 (kept in this browser, ?notrack=0 undoes it): Cloudflare adds its own visitor beacon to every page on the way; tell it it already ran, and drop anything it would send */(function(){try{var m=location.search.match(/[?&]notrack=([01])/);if(m)localStorage.setItem('visa.notrack',m[1]);if(localStorage.getItem('visa.notrack')!=='1')return;window.__cfBeacon={load:'single'};var r=/\/cdn-cgi\/rum/,n=navigator,b=n.sendBeacon,f=window.fetch,x=XMLHttpRequest.prototype,o=x.open,s=x.send;if(b)n.sendBeacon=function(u,d){return r.test(String(u))||b.call(n,u,d)};if(f)window.fetch=function(u){return r.test(String(u&&u.url||u))?Promise.resolve(new Response(null,{status:204})):f.apply(this,arguments)};x.open=function(a,u){this._nt=r.test(String(u));return o.apply(this,arguments)};x.send=function(){if(!this._nt)return s.apply(this,arguments)}}catch(e){}})();</script>'''


def _head(lang, page, title, desc, ld):
    w = W[lang]
    en, zh = SITE + _url("en", page), SITE + _url("zh", page)
    me = zh if lang == "zh" else en
    return ("<!doctype html>\n<html lang=\"%s\"><head><meta charset=\"utf-8\">\n" + NOTRACK + "\n%s\n"
            "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n"
            "<title>%s</title>\n<meta name=\"description\" content=\"%s\">\n"
            "<link rel=\"canonical\" href=\"%s\">\n"
            "<link rel=\"alternate\" hreflang=\"en\" href=\"%s\"><link rel=\"alternate\" hreflang=\"zh-Hans\" href=\"%s\"><link rel=\"alternate\" hreflang=\"x-default\" href=\"%s\">\n"
            "<meta property=\"og:type\" content=\"website\"><meta property=\"og:site_name\" content=\"Yizhou Yu\"><meta property=\"og:locale\" content=\"%s\">\n"
            "<meta property=\"og:title\" content=\"%s\"><meta property=\"og:description\" content=\"%s\"><meta property=\"og:url\" content=\"%s\">\n"
            "<meta property=\"og:image\" content=\"%s/assets/og.jpg\"><meta property=\"og:image:width\" content=\"1200\"><meta property=\"og:image:height\" content=\"630\">\n"
            "<meta name=\"twitter:card\" content=\"summary_large_image\"><meta name=\"twitter:site\" content=\"@yizhou_yu\"><meta name=\"twitter:image\" content=\"%s/assets/og.jpg\">\n"
            "<meta name=\"color-scheme\" content=\"light dark\">\n"
            "<link rel=\"icon\" href=\"data:image/svg+xml,%%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%%3E%%3Crect width='32' height='32' rx='7' fill='%%231E45FF'/%%3E%%3Cg fill='none' stroke='%%23fff' stroke-width='3' stroke-linecap='square'%%3E%%3Cpath d='M4.5 8.5 8 15.5 11.5 8.5M8 15.5V23.5'/%%3E%%3Cpath d='M13.5 8.5h6l-6 15h6'/%%3E%%3Cpath d='M20.5 8.5 24 15.5 27.5 8.5M24 15.5V23.5'/%%3E%%3C/g%%3E%%3C/svg%%3E\">\n"
            "<script>try{var t=(location.search.match(/[?&]theme=(dark|light)/)||[])[1]||localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}</script>\n"
            "<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\"><link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n"
            "<link rel=\"preload\" as=\"style\" href=\"%s\" onload=\"this.rel='stylesheet'\"><noscript><link rel=\"stylesheet\" href=\"%s\"></noscript>\n"
            "<link rel=\"stylesheet\" href=\"/vlogs/pages.css?v=%s\">\n"
            "<script type=\"application/ld+json\">%s</script>\n"
            "<script defer src=\"/vlogs/pages.js?v=%s\"></script>\n"
            "</head><body>\n"
            "<nav class=\"top\"><a href=\"/\">← yizhouyu.dev</a><span class=\"sp\"></span><a href=\"/vlogs/?lang=%s\">%s</a><a href=\"%s\" hreflang=\"%s\" lang=\"%s\">%s</a></nav>\n"
            ) % (w["html"], GEN, _e(title), _e(desc), me, en, zh, en, w["og"], _e(title), _e(desc), me, SITE, SITE, _e(FONT_URL), _e(FONT_URL),
                 _hash("vlogs/pages.css"), _ld(ld), _hash("vlogs/pages.js"), w["lang_q"], w["map"],
                 _url(w["other"], page), W[w["other"]]["html"], W[w["other"]]["html"], w["switch"])


def _foot(lang):
    w = W[lang]
    maps = " · ".join('<a href="%s">%s</a>' % (h, _e(t)) for h, t in w["maps"])
    return ("<footer class=\"foot\">\n<p>%s%s%s</p>\n<p><a href=\"%s\" rel=\"noopener\">%s ↗</a></p>\n</footer>\n</body></html>\n"
            % (w["more_maps"], w["colon"], maps, CHANNEL_URL, _e(w["channel"])))


def _crumbs(lang, items):
    """items: [(name, path)]; the last one is this page (not a link on the page, but in the BreadcrumbList)."""
    links = " › ".join('<a href="%s">%s</a>' % (p, _e(n)) for n, p in items[:-1])
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + p} for i, (n, p) in enumerate(items)]}
    return '<p class="crumbs">%s</p>\n' % links, ld


def _video(e, lang, area, stops):
    w = W[lang]
    x = LAST["yt"]["videos"][e["id"]]
    where = w["sep"].join(stops[k][lang] for k in e["at"])
    return {"@type": "VideoObject", "name": e[lang], "url": "https://www.youtube.com/watch?v=" + e["id"],
            "embedUrl": "https://www.youtube.com/embed/" + e["id"], "thumbnailUrl": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % e["id"],
            "uploadDate": x["published"], "duration": "PT%dM%dS" % (e["s"] // 60, e["s"] % 60),
            "description": ("Filmed in %s%s." % (where, ", " + w["month"](e["when"]) if e.get("when") else "")) if lang == "en"
            else "拍摄地点：%s%s。" % (where, "，" + w["month"](e["when"]) if e.get("when") else ""),
            "contentLocation": {"@type": "Place", "name": area[lang]}}


def area_page(a, lang, all_areas):
    w, stops, eps = W[lang], LAST["stops"], a["eps"]
    name, n, p = a[lang], len(eps), len(a["places"])
    inline = "the " + name if lang == "en" and a["code"] in THE else name
    whens = sorted(e["when"] for e in eps if e.get("when"))
    span = w["span"](whens[0], whens[-1]) if whens else ""
    # each episode once, under the first of its places in this state or country; the places with the most episodes first
    groups = {}
    for e in eps:
        groups.setdefault(next(k for k in e["at"] if land_of(stops[k]["in"]) == a["code"]), []).append(e)
    order = sorted(groups, key=lambda k: (-len(groups[k]), stops[k]["en"]))
    names = [stops[k][lang] for k in order + [k for k in a["places"] if k not in groups]]
    title, desc = w["title"](name, n, p), w["desc"](inline, n, names[:3], max(0, p - 3))
    crumbs, crumbs_ld = _crumbs(lang, [(w["site"], "/"), (w["map"], "/vlogs/"), (w["hub"], _url(lang, HUB)), (name, _url(lang, a["slug"]))])
    me = SITE + _url(lang, a["slug"])
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "description": desc, "url": me, "inLanguage": w["html"],
           "dateModified": a["last"], "about": {"@type": "Place", "name": name},
           "isPartOf": {"@type": "WebSite", "name": "Yizhou Yu", "url": SITE + "/"},
           "mainEntity": {"@type": "ItemList", "numberOfItems": n, "itemListElement": [
               {"@type": "ListItem", "position": i + 1, "item": _video(e, lang, a, stops)} for i, e in enumerate(eps)]}}, crumbs_ld]
    out = [_head(lang, a["slug"], title, desc, ld), '<main class="pg">\n', crumbs,
           '<h1>%s</h1>\n<p class="lede">%s</p>\n' % (_e(w["h1"](name)), _e(w["lede"](inline, n, p, span)))]
    links = ['<a class="btn" href="/vlogs/?sel=%s&amp;lang=%s">%s</a>' % (order[0], w["lang_q"], w["show_map"])]
    visited = open(os.path.join(ROOT, "trip", "visited.js"), encoding="utf-8").read()
    if "'%s'" % a["code"] in visited:
        links.append('<a href="/trip/?%ssel=%s&amp;lang=%s">%s</a>' % ("v=us&amp;" if in_us(a["code"]) else "", a["code"], w["lang_q"], _e(w["trip"](name))))
    vp = ("demo/visa/zh/cn/%s/" if lang == "zh" else "demo/visa/cn/%s/") % a["slug"]
    if os.path.exists(os.path.join(ROOT, vp, "index.html")):
        links.append('<a href="/%s">%s</a>' % (vp, _e(w["visa"](inline))))
    out.append('<p class="acts">%s</p>\n' % "".join(links))
    shown = 0
    for k in order:
        out.append('<section class="place" id="%s"><h2><span>%s</span><span class="n">%s</span><a class="loc" href="/vlogs/?sel=%s&amp;lang=%s">%s</a></h2>\n<ul class="eps">\n'
                   % (_e(k), _e(stops[k][lang]), w["eps"](len(groups[k])), _e(k), w["lang_q"], w["on_map"]))
        for e in groups[k]:
            shown += 1
            meta = ([w["month"](e["when"])] if e.get("when") else []) + [w["minutes"](e["s"])]
            others = [stops[z][lang] for z in e["at"] if z != k]
            out.append('<li><a class="ep" href="https://www.youtube.com/watch?v=%s"><span class="th"><img src="https://i.ytimg.com/vi/%s/mqdefault.jpg" alt="" width="320" height="180"%s decoding="async"></span>'
                       '<span class="tx"><span class="tt">%s</span><span class="mt">%s</span>%s</span></a></li>\n'
                       % (e["id"], e["id"], "" if shown <= 4 else ' loading="lazy"', _e(e[lang]), " · ".join(meta),
                          '<span class="also">%s%s%s</span>' % (w["also"], w["colon"], _e(w["sep"].join(others))) if others else ""))
        out.append("</ul></section>\n")
    rest = [x for x in all_areas if x is not a]
    out.append('<nav class="near"><h2>%s</h2><ul>%s</ul></nav>\n</main>\n' % (
        w["others"], "".join('<li><a href="%s">%s</a> <span>%s</span></li>' % (_url(lang, x["slug"]), _e(x[lang]), w["eps"](len(x["eps"]))) for x in rest)))
    out.append(_foot(lang))
    return "".join(out)


def hub_page(all_areas, lang):
    w, eps, stops = W[lang], LAST["eps"], LAST["stops"]
    title = w["hub_title"]
    desc = w["hub_desc"](len(eps), len(all_areas))
    crumbs, crumbs_ld = _crumbs(lang, [(w["site"], "/"), (w["map"], "/vlogs/"), (w["hub"], _url(lang, HUB))])
    me = SITE + _url(lang, HUB)
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "description": desc, "url": me, "inLanguage": w["html"],
           "isPartOf": {"@type": "WebSite", "name": "Yizhou Yu", "url": SITE + "/"},
           "mainEntity": {"@type": "ItemList", "numberOfItems": len(all_areas), "itemListElement": [
               {"@type": "ListItem", "position": i + 1, "name": x[lang], "url": SITE + _url(lang, x["slug"])} for i, x in enumerate(all_areas)]}}, crumbs_ld]
    out = [_head(lang, HUB, title + w["tail"], desc, ld), '<main class="pg">\n', crumbs,
           '<h1>%s</h1>\n<p class="lede">%s</p>\n' % (_e(title), _e(w["hub_lede"](len(eps), len(stops), len(all_areas)))),
           '<p class="acts"><a class="btn" href="/vlogs/?lang=%s">%s</a></p>\n' % (w["lang_q"], w["show_map"])]
    for label, part in ((w["us"], [x for x in all_areas if in_us(x["code"])]), (w["abroad"], [x for x in all_areas if not in_us(x["code"])])):
        if not part:
            continue
        out.append('<section><h2>%s</h2>\n<ul class="areas">\n' % _e(label))
        for x in part:
            out.append('<li><a href="%s">%s</a><span>%s · %s</span></li>\n' % (_url(lang, x["slug"]), _e(x[lang]), w["eps"](len(x["eps"])), w["places"](len(x["places"]))))
        out.append("</ul></section>\n")
    out.append("</main>\n")
    out.append(_foot(lang))
    return "".join(out)


def about_static(all_areas):
    """The text for crawlers inside the closed About dialog of /vlogs/ (both languages: the map has one address)."""
    eps, stops = LAST["eps"], LAST["stops"]
    names, count = lands(), {}
    for e in eps:
        for c in dict.fromkeys(land_of(stops[k]["in"]) for k in e["at"]):
            count[c] = count.get(c, 0) + 1
    us = [c for c in count if c.startswith("US-") and c != "US-DC"]
    other = sorted((c for c in count if c not in us), key=lambda c: (not in_us(c), -count[c], names[c]["en"]))
    def links(lang):
        return W[lang]["sep"].join('<a href="%s">%s</a>' % (_url(lang, x["slug"]), _e(x[lang])) for x in all_areas)
    zh = [names[c]["zh"] for c in other]
    en = [("the " if c in THE else "") + names[c]["en"] for c in other]
    zh_other = "、".join(zh[:-1]) + "和" + zh[-1] if len(zh) > 1 else "".join(zh)
    en_other = ", ".join(en[:-1]) + " and " + en[-1] if len(en) > 1 else "".join(en)
    return ("<!-- vlogs:static: generated by tools/build_vlogs.py. For crawlers that run no JavaScript; the map puts its own About here when it is opened. -->\n"
            "<div lang=\"zh-Hans\"><h2>旅行视频地图</h2>\n"
            "<p>YouTube 频道「Yizhou的一周」的每一集公开的旅行视频，钉在拍摄的地方：%d 集，%d 个地方，在美国 %d 个州，以及%s。视频的标题、日期和时长来自 YouTube，拍摄地点是我按每一集标的。</p>\n"
            "<p>按州和国家看：%s。<a href=\"%s\">全部列表</a></p></div>\n"
            "<div lang=\"en\"><h2>Travel vlog map</h2>\n"
            "<p>Every public travel vlog on my YouTube channel, pinned where it was filmed: %d episodes in %d places, across %d US states, %s. Titles, dates and lengths come from YouTube; I mark where each episode was filmed.</p>\n"
            "<p>By state and country: %s. <a href=\"%s\">The full list</a></p></div>\n"
            "<!-- /vlogs:static -->") % (len(eps), len(stops), len(us), zh_other, links("zh"), _url("zh", HUB),
                                       len(eps), len(stops), len(us), en_other, links("en"), _url("en", HUB))


STATIC = re.compile(r"<!-- vlogs:static.*?<!-- /vlogs:static -->", re.S)


def pages():
    """{path from the repository root: text} for every generated page, the sitemap and vlogs/index.html with its static text.
    Call after build()."""
    all_areas = areas()
    out = {}
    for lang in ("en", "zh"):
        out[_url(lang, HUB)[1:] + "index.html"] = hub_page(all_areas, lang)
        for a in all_areas:
            out[_url(lang, a["slug"])[1:] + "index.html"] = area_page(a, lang, all_areas)
    newest = max(a["last"] for a in all_areas)
    rows = ["  <url><loc>%s%s</loc><lastmod>%s</lastmod></url>" % (SITE, _url(lang, HUB), newest) for lang in ("en", "zh")]
    rows += ["  <url><loc>%s%s</loc><lastmod>%s</lastmod></url>" % (SITE, _url(lang, a["slug"]), a["last"]) for a in all_areas for lang in ("en", "zh")]
    out["vlogs/sitemap.xml"] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rows) + "\n</urlset>\n"
    idx = open(os.path.join(ROOT, "vlogs", "index.html"), encoding="utf-8").read()
    assert STATIC.search(idx), "vlogs/index.html has no <!-- vlogs:static --> block"
    out["vlogs/index.html"] = STATIC.sub(lambda m: about_static(all_areas), idx, count=1)
    return out


def generated_on_disk():
    """The generated pages now in vlogs/ (found by their first line), to remove the ones that are no longer made."""
    out = []
    for f in glob.glob(os.path.join(ROOT, "vlogs", "*", "index.html")) + glob.glob(os.path.join(ROOT, "vlogs", "zh", "*", "index.html")):
        if GEN in open(f, encoding="utf-8").read(400):
            out.append(os.path.relpath(f, ROOT))
    return out


def stale_pages():
    """What --check reports: a generated file that differs from what the catalog makes, or a page that is no longer made."""
    want, bad = pages(), []
    for rel, text in want.items():
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p) or open(p, encoding="utf-8").read() != text:
            bad.append(rel)
    bad += [rel for rel in generated_on_disk() if rel not in want]
    return bad


def write_pages():
    want = pages()
    for rel, text in want.items():
        p = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        if not os.path.exists(p) or open(p, encoding="utf-8").read() != text:
            open(p, "w", encoding="utf-8").write(text)
    for rel in generated_on_disk():
        if rel not in want:
            os.remove(os.path.join(ROOT, rel))
            d = os.path.dirname(os.path.join(ROOT, rel))
            if not os.listdir(d):
                os.rmdir(d)
    return len([r for r in want if r.endswith("index.html") and r != "vlogs/index.html"])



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
        stale = stale_pages()
        if stale:
            sys.exit("out of date: %s: run python3 tools/build_vlogs.py" % ", ".join(stale))
        print("ok:", n, "episodes")
        sys.exit(0)
    open(OUT, "w", encoding="utf-8").write(js)
    stamp()
    print("vlogs/episodes.js:", n, "episodes in", nr, "playlists")
    print("vlogs/ pages:", write_pages(), "(a state or country with %d+ episodes, English and Chinese, and the list)" % PAGE_MIN)
