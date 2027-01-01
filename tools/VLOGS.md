# The video catalog: one place for every YouTube video the site shows

**更新视频地图 (when he asks; nothing runs on a schedule):**

```bash
cd ~/Desktop/yizhouyu.github.io && git checkout -b vlogs-$(date +%F) origin/master
python3 tools/vlog_sync.py --site-only   # pull from YouTube (read-only, youtube-manager's sign-in on this Mac), regenerate /vlogs/ and the home page, check
git add tools/vlog_youtube.json vlogs index.html && git commit -m "vlogs: sync with YouTube" && git push -u origin HEAD && gh pr create --fill
```

Only public videos are stored. No API key, no secret: the pull runs in youtube-manager's own venv with its existing sign-in and
writes only `tools/vlog_youtube.json` here. A new episode with no confirmed place is pinned automatically (below) and listed as
a question; the /trip/ links need the full `python3 tools/vlog_sync.py` (scratch-map, see "The command").

Every page that shows a video of the channel 「Yizhou的一周」 is generated from one catalog, so a new episode (or one made
private) reaches all of them with one command.

## The catalog (tools/)

| File | What | Who writes it |
|---|---|---|
| `vlog_youtube.json` | Public facts pulled from YouTube: every public video (Chinese and English title, published, filmed, length, Studio location) and every public playlist with its videos in order. Private, unlisted and scheduled videos are never in it. | `build_vlogs.py --pull` (or `vlog_sync.py`), read-only, with youtube-manager's sign-in on this Mac, when he asks. Never by hand. |
| `vlog_places.json` | What only he can confirm: `stops` (places with coordinates; optional `names`, other spellings a title may use) and, per episode, `videos[id]` = `{at: [stops], why: evidence, en?: English title, when?: 'YYYY-MM', trip?: 'YYYY-MM CODE'}`; `home.cards` = the four playlists shown as cards on the home page, each with the video whose thumbnail it uses. | By hand, from his answers. |

`build_vlogs.py` also holds `REGIONAL`: the travel playlists, their order and their short Chinese and English names (used by
/vlogs/ and the home page), and `OTHER`: the public playlists that are not travel. A new public playlist in neither list is a
question (`kind: playlist`) until it is added to one: its episodes are not travel episodes before that (the Guatemala & Belize
playlist was missing from `REGIONAL` until 2026-12-09, so episode 131 was not on /vlogs/).

A travel episode = a public video in a `REGIONAL` playlist and not in the Shorts playlist.

An explainer (讲解) is not a travel episode: a public video with a row `{"kind": "explainer", "region": "<id in REGIONAL>",
"at": ["<stop>"], "why": …}`, in no playlist. /vlogs/ shows it in that region, marked "Explainer / 讲解", with the month it was
published; its stop is the country it is about (the middle of it), not a place filmed. It is not in the "N travel vlogs" counts,
the pages per state or country, or the /trip/ links. A region with no public playlist yet has a code of its own in `REGIONAL`
(`CRI`): put the playlist's id there, and in the row, when it gets one.

## What is generated

| Where | From | How |
|---|---|---|
| /vlogs/ (`vlogs/episodes.js`) | every travel episode with a place | `build_vlogs.py` |
| /vlogs/&lt;slug&gt;/, /vlogs/zh/&lt;slug&gt;/, /vlogs/places/, `vlogs/sitemap.xml`, the text for crawlers in the About of /vlogs/ | the same episodes: a page per state or country with 2+ episodes (English and Chinese), their list and sitemap | `build_vlogs.py` (`pages()`), with episodes.js; a page whose state drops under 2 episodes is removed |
| Home page, Vlogs section (`index.html`) | `home.cards` + every other regional playlist as a chip; "N travel vlogs" (twice) = the exact number of travel episodes, the same as the big number of /vlogs/ | between `<!-- vlogs:home -->` markers and in `data-vlogs-count` |
| /trip/ vlog links | each episode's trip | written into the rows of his trips in scratch-map's `visited.js`, then published with `tools/sync_trip.py` as usual. The template's code knows nothing of the catalog. |

Not connected (nothing there goes stale): Life in Weeks (only the channel link), the blog (one video embedded in
`claude-code-edits-my-vlogs`, checked like every page), Bilibili.

### Which trip an episode belongs to

1. `trip` in its row, when set: `"2026-11 GTM"` = the row of `visited.js` with that `when` and that place code (for a row that
   gives each place its own words, the place whose link is meant). `""` = not a trip (e.g. a weekend in New York, where we live).
2. Otherwise, the trip whose row already links to that very episode (`yt('…')` or `from('…', …)`): he chose it.
3. Otherwise, the one trip whose places include the state or country of one of the episode's stops and whose months
   (`when` to `to`) include the month it was filmed (YouTube's recording date, or `when` in its row).

No trip or more than one: it is a question for him, never a guess.

### The /trip/ link a trip gets

A link that works is his choice and stays as it is. A missing link is filled, a broken one (the video or playlist is no longer
public) is replaced, or removed when the trip has no public episode left:
one episode → `yt('id')`; several in one regional playlist → `from(first, PL.region)` (the playlist, opened at the first of
them); otherwise the first episode. A new regional playlist gets its entry in `const PL`.

## A new episode with no confirmed place yet

- `build_vlogs.auto` puts it on the map at the next update, from what the episode itself says, first that answers: (1) the
  stops its Chinese or English title names (`zh`, `en` or `names`), (2) YouTube Studio's recording location within 50 km of a
  stop, (3) one pin for its playlist's region, at the centre of the region's confirmed places and named as the region. Only the
  region's own stops and stops no episode uses yet count, so stops for coming episodes can be added ahead (as for Guatemala &
  Belize). Episodes placed this way carry `auto: 1` in `episodes.js`; the daily run still asks him (`questions`, with `auto`
  and `auto_why`), and his row replaces the automatic place.
- **Nothing answers** (a brand-new region with no confirmed place, no place in the title, no recording location): the episode
  stays off /vlogs/ (counted on the home page) and is a question; the build never fails for it.

## The command

```bash
python3 tools/vlog_sync.py            # 同步视频: pull, regenerate everything, write the /trip/ links, check
python3 tools/vlog_sync.py --site-only  # 更新视频地图: pull and regenerate this site only (no /trip/, no scratch-map), check
python3 tools/vlog_sync.py --offline  # the same from the committed pull
python3 tools/vlog_sync.py --plan     # read-only: pull into a temp file, print JSON: new / gone / changed videos, questions, what is out of date
python3 tools/vlog_sync.py --check    # read-only, offline: exit 1 on an error (GitHub Actions runs it on every pull request)
```

`--scratch-map PATH` writes the /trip/ links into another checkout (default `~/Desktop/scratch-map`; it must be clean and not
behind `origin/main`). After `visited.js` changes there: commit it there (branch + pull request), then here
`python3 tools/sync_trip.py ~/Desktop/scratch-map`; once that pull request is merged, run `python3 tools/sync_trip.py` again so
`trip/SOURCE.txt` names the merged commit.

### A new episode, by hand

1. `python3 tools/vlog_sync.py --plan` lists it under `questions` (`kind: place`) with hints: YouTube Studio's location, the
   youtube-manager project (`episode`), its playlists, and where the page shows it meanwhile (`auto`, `auto_why`).
2. Ask him where it was filmed and, if the question is `kind: trip`, which trip it belongs to. Do not guess.
3. Add his answer to `vlog_places.json`: a stop if the place is new (`{zh, en, ll: [lat, lng], in: 'US-CA' | 'MEX' | …}`),
   and the row `"<id>": {"at": ["<stop>"], "why": "<evidence>"}` (plus `en` when YouTube has no English title, `trip` when asked).
4. `python3 tools/vlog_sync.py`, then commit `tools/ vlogs/ index.html trip/` and open a pull request (and the scratch-map one).

## The check

Errors (exit 1, block the pull request):
- a page (`index.html`, `404.html`, `blog/**/index.html`, `trip/visited.js`, `vlogs/episodes.js`) shows a video or playlist
  that is not public on the channel;
- `vlogs/episodes.js` or the home Vlogs section differs from what the catalog generates;
- a /trip/ link points to a video or playlist that is not public.

Warnings (exit 0; the daily run turns them into questions): a public playlist that is neither travel nor known as not travel,
a travel episode with no confirmed place, an episode whose trip is unknown
or ambiguous, a trip that has episodes but no link on /trip/ yet (scratch-map not synced).

## When something goes wrong

- **YouTube cannot be reached** (quota, sign-in, network): the pull stops before writing anything; the old catalog stays. The
  daily run only reports it.
- **No place for a new episode:** /vlogs/ shows it where `auto` puts it (see above), /trip/ links it only once he
  has answered; everything else still updates.
- **A video made private, deleted, or still scheduled:** the next pull leaves it out, so it disappears from /vlogs/, the
  counts and the playlists' chips; a /trip/ link to it is replaced or removed; the check fails until that is done.

## The daily run (step for 「YouTube 发布后跟进」)

The Orca automation 「YouTube 发布后跟进」 runs this after its own steps (its prompt holds the same text):

> 7. Videos on yizhouyu.dev. `cd ~/Desktop/yizhouyu.github.io && git fetch -q && python3 tools/vlog_sync.py --plan`
>    (read-only: it pulls into a temporary file and changes no file).
>    - If it fails (quota, sign-in, network): say so in the summary and change nothing.
>    - If `new` has no travel episode and `questions`, `gone` and `to_update` are all empty: nothing to do, don't mention it.
>    - Questions come only from new public episodes. Ask him each one in the summary as a one-line question he can answer with
>      a word: episode and title, the place suggested by `youtube_location` / `episode` / `playlists`, and for `kind: trip` the
>      candidate trips (e.g. 「132 集《…》：拍摄地点 阿卡特南戈火山（危地马拉），算 2026-11 危地马拉那趟？回 是 / 改成 …」).
>      Never guess. Write no file until he has answered.
>    - Once he has answered (or straight away when there is no question but `gone` or `to_update` is not empty): in
>      `~/Desktop/scratch-map` `git checkout -b vlogs-<date> origin/main`; make a worktree of yizhouyu.github.io from
>      `origin/master` on branch `yizhouyu/vlogs-<date>`; there add his answers to `tools/vlog_places.json` as tools/VLOGS.md
>      says and run `python3 tools/vlog_sync.py`. If it changed `visited.js`: commit and push in scratch-map and open a pull
>      request, then in the worktree `python3 tools/sync_trip.py ~/Desktop/scratch-map`. Then `python3 tools/vlog_sync.py
>      --check` must exit 0; commit, push, open a pull request. Never merge or deploy: give him the links (scratch-map first).
