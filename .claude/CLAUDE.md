# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Overview

Personal website for Yizhou Yu (Meta). Static HTML/CSS/JS on GitHub Pages, no build step. Pushing to `master` deploys to production (2-3 min).

- Domain: https://yizhouyu.dev (`CNAME`); yizhouyu.github.io 301-redirects to it. The old second domain yzyzy.dev was released in Oct 2026: never link to it.
- Repo: https://github.com/yizhouyu/yizhouyu.github.io

```
index.html              Home (hero, Now, Writing, Work, Vlogs, Weeks ruler, Contact, Work (last); "At a glance" rail)
assets/site.css         The whole design system (tokens, nav, rail, buttons, post layout)
assets/site.js          Theme toggle, YZY mark, proof counters, weeks ruler, GoatCounter view counts, post extras, Giscus (ruler milestones come from /weeks/api/milestones: flag an event with `home: true` in life-in-weeks-nextjs life-events.ts; the list in site.js is only the offline fallback)
blog/index.html         Essays list
blog/posts/<slug>/      index.html + images/ (cover.*, cover-thumb.* for list/home)
blog/BLOG_TEMPLATE.md   Post skeleton + checklist
data/                   profile.jpg (original), profile-1400.jpg (web copy used on the site)
tools/cjk_subset.py     Regenerates the Chinese font subsets
tools/topo.py           Draws the contour lines of every page head into site.css (one terrain, lines never cross; --check)
tools/verify_bodies.py  Checks post bodies are unchanged vs a git revision
tools/protect.mjs       Builds password-protected pages from ../private-pages (see tools/PROTECT.md)
secret/                 Generated ciphertext of a protected test page; never hand-edit
404.html                Custom not-found page (GitHub Pages serves it for any missing path)
sitemap.xml, robots.txt Add each new post to sitemap.xml
blog/feed.xml           RSS feed, generated from blog/index.html by tools/build_feed.py (rerun after adding a post)
weeks/                  Served by a separate app; do not touch
trip/                   Map of where we have been, generated from yizhouyu/scratch-map; see "Trip map" below (been/, trips/ redirect to it)
vlogs/                  Travel vlog map: every travel episode pinned where it was filmed; see "Vlog map" below
tests/                  Browser and data checks for /vlogs/ (node --test tests/*.test.mjs)
tools/vlog_sync.py      The video catalog: every YouTube video the site shows comes from it; see "YouTube videos" below
assets/feedback.js      The Feedback dialog of every page; see "Feedback" below (workers/site-feedback is its Worker)
tools/stamp_assets.py   Cache-busting for site.css, site.js, feedback.js
tools/indexnow.py       Tells Bing and others which pages changed, for every sitemap in robots.txt; see "IndexNow"
```

**Cache-busting:** pages link `/assets/site.css?v=<hash>` and `/assets/site.js?v=<hash>` (GitHub Pages caches assets ~10 min); `site.js` and `vlogs/app.js` import `/assets/feedback.js?v=<hash>`. After editing any of the three, run `python3 tools/stamp_assets.py` (stamps every page and the blog template; `--check` only reports), then `python3 tools/build_vlogs.py` if `vlogs/app.js` changed.

Pages use root-absolute paths (`/assets/site.css`, `/blog/posts/...`), so test with a local server from the repo root: `python3 -m http.server 8791 --bind 127.0.0.1`.

## Design System: "Bright Grid" (direction E)

Hairline-gridded editorial layout. Everything lives in `assets/site.css`; pages keep only page-specific CSS inline (home sections, blog list).

- **Soft look (home, /demo/, /blog/, every essay, 404):** `<html class="soft soft-ui">` (+ `one-lang` on pages in one language, so a Chinese word inside English stays visible). Faint page `--pg`, white sheet `.bh` with the contour lines (an empty `<span class="topo" aria-hidden="true">` in the head; the drawing lives once in `assets/site.css`, made by `tools/topo.py`, and each kind of page places its summit there), rounded cards `.card`, pill buttons, numbered `.shd` heads, normal-case titles. The shared pieces are the `.soft-ui` rules in `assets/site.css`; pages add only their own layout inline.

- **Tokens** (`:root`, dark overrides under `prefers-color-scheme` and `[data-theme="dark"]`): `--bg #fff / --bg-2 / --ink #0B0D12 / --ink-2 / --muted / --line / --accent #1E45FF (dark #6F8BFF) / --tint / --live`. Never hardcode colors; use tokens.
- **Type:** Archivo (variable, width 100-125) for everything; Noto Sans SC for Chinese. Display headings use class `d` (weight 900, wide, uppercase, tight leading). Small labels use `cap` (12px caps, muted).
- **Structure:** `.frame` > `.nav` (hairline cells) + `.page` (main + sticky `.rail` "At a glance") + `.foot`. Sections are `.sec` with numbered `.sec-top`. Chips `.chip`, buttons `.btn`/`.btn.primary`, inline links `.lnk`.
- **YZY mark:** `<a class="yzy"><span class="y1">Y</span><span class="z">Z</span><span class="y2">Y</span></a>`; the two Ys swap places (palindrome). Footer line: "YZY reads the same both ways."
- **Dark mode:** toggle in the nav (`[data-theme-toggle]`), stored in localStorage key `theme`. An inline snippet in `<head>` applies it before paint; `?theme=dark|light` overrides it (used for screenshots).
- **Copy rules:** no "Last updated" or colophon lines. Write "AI-generated content (AIGC)" on first mention. Page heads carry no self-introduction small print (no "Made in New York"-style collar line, no "Things I built…" lede under the title): the title and its facts only, in both languages; the meta description stays (the owner, 2027-01-01, on /demo/).
- **Responsive:** breakpoints 1100 / 900 / 600px; no horizontal overflow at 375px.

## Link previews (required in `<head>` of every page)

Each page has a canonical link plus Open Graph and Twitter tags (`summary_large_image`, `@yizhou_yu`). Home and blog list use `/assets/og.jpg` (1200×630 card); each post uses its own `images/og.jpg`. Pages also carry JSON-LD structured data (home: Person + WebSite; blog list: Blog; posts: BlogPosting). The block is in `blog/BLOG_TEMPLATE.md`; keep the Person `sameAs` links in `index.html` in sync with the Elsewhere links.

## Analytics (required in `<head>` of every page)

Google tag `G-T39LJ72QFL`, Cloudflare beacon (token `8502e35b873b4becad641200564f6c41`), GoatCounter (`//gc.zgo.at/count.js`, `data-goatcounter="https://yizhouyu.goatcounter.com/count"`). Copy the block from an existing page verbatim. View counts come from `https://yizhouyu.goatcounter.com/counter/<path>.json` via `[data-gc-path]` elements (handled in `site.js`).

## Password-protected pages

The repo is public, so private pages are encrypted locally and only ciphertext is committed; the browser decrypts after the password is typed. Full guide: `tools/PROTECT.md`.

- Source: `vault/<page>/index.html` (+ assets) in the private repo `yizhouyu/private-pages`, checked out beside this repo; passwords in its git-ignored `passwords.json`. Never copy or quote their contents into this repo.
- Build: `node tools/protect.mjs` (no dependencies; verifies itself after every build). It writes `<page>/index.html` (gate page with the encrypted HTML inline) and one `<id>.enc` per asset. Commit that folder; never edit it by hand.
- The gate template is `tools/protect-gate.html` + `tools/protect-runtime.js`; after changing either, rebuild every page.
- Protected pages are exempt from the analytics, link-preview, sitemap, feed and CJK-subset rules: no third-party scripts on them, `noindex`, and do not add them to `sitemap.xml` or link them from public pages.

## Trip map (`/trip/`)

"Where we've been": three maps (world, US states, Chinese provinces); places the owner and his wife have been to are in colour, the rest is gold; each place lists the year and month of every visit. Public: indexed (no `noindex`), in `sitemap.xml` (`/trip/` and `/trip/make/`), linked from the home page ("Where we've been →"); not in the nav.

- **The code and the list of trips live in a separate public repository, https://github.com/yizhouyu/scratch-map** (a template others can copy; local checkout `~/Desktop/scratch-map`). Nothing under `trip/` is edited by hand.
- **To add a trip or change anything:** edit in that repository (`visited.js` for trips: its header documents every field), commit and push there, then here run `python3 tools/sync_trip.py` (copies from GitHub and stamps every reference with a version), commit `trip/` and push. After the push, wait for Pages and open https://yizhouyu.dev/trip/ in a fresh browser and in one that still holds the previous version.
- Rules for the data, from the owner: only places actually visited (no bookings, plans or airport transfers); a place's card names only sights inside that place (check which side of Lake Tahoe, the Columbia River Gorge, Death Valley); a trip that covered several places gives each its own words; no placeholder text for a missing date or place, leave it out; who went is recorded as together / both of us (not on the same trip) / I went / my wife went, and the public files never name her; the interface never says "scratch" ("Not been to yet"). His Notion database "What we've done together" (rows tagged Travel) is the authority for trips they took together.
- The text for crawlers in the closed About dialog (the template's empty `site:about` block) comes from `tools/trip_about.html`, its numbers counted from `visited.js` by `tools/sync_trip.py`; the JSON-LD of /trip/ and /trip/make/ is in `tools/trip_head.html` and `tools/trip_make_head.html`.
- `/been/visited.js` is a stub that sends a browser still holding the old `/been/` code to `/trip/` (404s seen in the Cloudflare logs, 2026-12-05); `/demo/visa/visa/` redirects to `/demo/visa/` (404s of `/demo/visa//visa/`; no page of ours links it, so it is an outside link or crawler; the page also lives in the visa source `site/visa/`, so deploys keep it).
- `/been/` and `/trips/` are redirect pages to `/trip/`; the copy that the scratch-map repository publishes at `/scratch-map/` also sends visitors to `/trip/`.
- The page loads the site's analytics from a small host-gated script instead of the verbatim block (so copies of the template do not report to the owner's accounts), and uses system CJK fonts, so it is outside `tools/cjk_subset.py`.

## Visa map search pages (`/demo/visa/{cn,in,ph,mx,co,do,spain,france,canada}/`, `/demo/visa/zh/cn/`, `/demo/visa/es/…/`)

One static page per destination (Chinese passport, + US visa, + US green card on one page), English and Chinese with hreflang, plus three list pages per language and `demo/visa/sitemap.xml` (listed in `robots.txt`). Pilot since 2026-12-05: only the destinations where the US visa or green card was looked into by hand. Generated from the visa data by `build/pages.mjs` in the visa source folder (run by its `build_data.py`; checks in its `tests/pages.mjs`) and shipped with the rest of `demo/visa/` by `deploy.py visa`: never edit them here. They count page views through `demo/visa/pages.js`, host-gated like the maps. The same build writes the text for crawlers inside the closed About dialog of `demo/visa/index.html` (between `<!-- visa:static -->` markers) and the map's JSON-LD sits in its `<head>` there.

- Passports on the map: China, India, the Philippines, Mexico, Colombia, the Dominican Republic, Spain, France, Canada, the US, Singapore; languages: Chinese, English, Spanish (picking a Spanish-speaking passport turns the page to Spanish, unless the visitor chose a language or the address has `lang=`); the visitor picks the passport, then none / US visa / green card. A passport or a language is data in the visa source (`build/passports.json`, `site/lang/`), no page code; its CHECKPOINT.md (last section) has the steps. India and the Philippines (2026-12-21) have search pages in English only (no Chinese hreflang), with one page for the whole Schengen area, and their sentences in `build/answers/{in,ph}.json`. Mexico, Colombia and the Dominican Republic (2026-12-21, second batch) have theirs in Spanish and English with hreflang, only for places where a US visa or green card really changes the result; Spain has one list page per language; France and Canada (2026-12-30, passport alone like Spain and Singapore) one each in English and Chinese (`/demo/visa/{,zh/}{france,canada}/`). Passports without the US visa / green card choice show a short line in its place saying why (`nodocs` in `build/passports.json`). A text in the data without its Spanish stops the build. Old addresses (`?id=vs`, `?id=gc`, no `id` = Chinese passport + green card) keep their meaning.
- Each destination page opens with one sentence that answers the question (also its meta description), the official source and the date it was checked. The sentences are by hand in `build/answers.json` of the visa source; each carries a fingerprint of the data it was written from, and the build stops when that data changes: read the official page again, rewrite the sentence, then update its `sig`. The Schengen places share one template. The green card and US visa lists show every visa-free, on-arrival and eVisa place, with counts taken from the data.

## Left or right side of the plane (`/demo/seat/`)

The interactive New York page, one English search page per airport (`/demo/seat/seattle/` and so on), the list `/demo/seat/airports/`, the sun calculator `/demo/seat/sun/` and `demo/seat/sitemap.xml` (in `robots.txt`). All of it is a copy: the source is `~/Desktop/main/demos/seat` (not in git), shipped by `_tasks/deploy.py seat`; never edit it here. The airport pages are generated from real flight tracks and airport weather by `airports/pages.py` there, which stops when a sentence no longer fits the numbers; how to add an airport, the tests and the weak spots are in its CHECKPOINT.md (last section), the counting in its ANALYTICS.md (no typed text, no chosen airports, dates or times).

## Will your bag fit (`/demo/bag/`)

A bag dropped into an airline's size box in 3D. Home in English and Chinese, 22 English search pages (per airline, per liters, a few questions), own `sitemap.xml` (in robots.txt). Everything in `demo/bag/` is generated: source, tests and notes are in `~/Desktop/main/demos/bag` (read its CHECKPOINT.md), shipped by `deploy.py bag`; never edit it here. Airline limits live in one file there (`data/data.json`); `node build/check_sources.mjs` re-reads the airlines' pages when the owner wants it (no schedule, his call). No prices on the pages, only links. A visitor's own bag size never enters the address bar or the counters.

## How big is a bed (`/demo/bed/`)

US mattress sizes in 3D with people, children, cats and dogs to scale: inches for each sleeper, two beds compared, a bed in a bedroom, and one simulated night. Home in English and Chinese, 18 English search pages, own `sitemap.xml` (in robots.txt). Everything in `demo/bed/` is generated: source, tests and notes are in `~/Desktop/main/demos/bed` (read its CHECKPOINT.md), shipped by `deploy.py bed`; never edit it here. Every number is computed by one model or has a source in `data/sources.json` there. No baby can be added to the bed, on purpose. Heights never enter the counts.

## How big is an acre (`/demo/acre/`)

Any area to scale on a real map (OpenFreeMap tiles, MapLibre), against a football field, Central Park or Texas; below 3,000 sq ft a furnished room instead. Home in English and Chinese, 18 English search pages, own `sitemap.xml` (in robots.txt). Everything in `demo/acre/` is generated: source, tests and notes are in `~/Desktop/main/demos/acre` (read its CHECKPOINT.md), shipped by `deploy.py acre`; never edit it here. The visitor's position never goes into an address, a link (unless they choose it) or the counts.

## See the other side's units (`/demo/units/`)

看懂对方的单位, area only for now: guess how big an acre (or a square kilometer) is, then six units two at a time on one map, the smaller laid over the bigger, a zoom through familiar things when they are far apart. English and Chinese, light and dark. Everything in `demo/units/` is generated: source, tests, the number table (NUMBERS.md) are in `~/Desktop/main/demos/units` (read its CHECKPOINT.md), shipped by `deploy.py units`; never edit it here. It shares acre's map, geometry and place search (one copy, in the acre source) and loads MapLibre and the font from `/demo/acre/`, so after a change to acre's shared code deploy both. Place and searches never enter the address or the counts.

## IndexNow (every page in a sitemap)

After a push to `master` that changes a page, a sitemap or `robots.txt`, `.github/workflows/indexnow.yml` runs `tools/indexnow.py`, which sends the changed and newly listed addresses to IndexNow (Bing and others; Google does not take part).

- It reads every sitemap named in `robots.txt`: a new demo needs only its `Sitemap:` line there, no code. Pages in no sitemap are never sent.
- Only new `?v=` stamps or a new font subset do not count as a change. Before sending it waits until the new version is live, compared without what Cloudflare changes in a page (its script, `http://` links).
- `a7275d3e6b891fb501db69dca4e03f42.txt` at the root is its public key file, not a secret: keep it. "Run workflow" sends one folder (such as `demo/acre`) or, left empty, every page once.
- Tests: `python3 -m unittest tests/test_indexnow.py` (run on every pull request by `vlogs.yml`).

## Vlog map (`/vlogs/`)

Every public travel vlog of the channel (Yizhou的一周), pinned where it was filmed; a pin opens the episodes made there, a tapped state (US map) or country (world map) shows its name as /trip/ names it, and every thumbnail goes to YouTube. The list, the region buttons and the count follow the US / World switch (US = the regions filmed wholly in the US); a numbered pin zooms in a little and lists every episode of its places. Top bar as on the other maps: ← yizhouyu.dev · About · Copy link (the current view) · light/dark (localStorage `theme`) · language; the footer and About link /trip/ and /demo/visa/. Public since 2026-12-05 (the owner's call): indexed, in `sitemap.xml`, linked from the home page's Vlogs section (`home.links` in `tools/vlog_places.json`), `/vlog/` redirects to it; `python3 tools/vlogs_launch.py` reports that state.

- Pages per state or country (SEO, 2026-12-14): `/vlogs/<slug>/` and `/vlogs/zh/<slug>/` for every state or country with 2+ episodes, the list `/vlogs/places/`, `vlogs/sitemap.xml` (in robots.txt) and the text for crawlers inside the closed About dialog of `vlogs/index.html` are generated with episodes.js by `build_vlogs.py` (`pages()`); never edit them; `--check` fails when one is stale. `node --test tests/seo_static.test.mjs` checks them and the static texts of the three maps.
- English titles: YouTube's own, or the `en` of the video's row for the 46 that have none on YouTube (confirmed by the owner on 2026-12-05).
- Data: `tools/vlog_youtube.json` (public facts from YouTube, written by `python3 tools/build_vlogs.py --pull`, read-only with the youtube-manager OAuth token; never edit by hand) and `tools/vlog_places.json` (by hand: one row per video, `at` = the places, `why` = the evidence; one row per place in `stops`). `python3 tools/build_vlogs.py` writes `vlogs/episodes.js` and stamps the `?v=` hashes of the page's own files.
- The map updates only when he asks (his call, 2026-12-09: no schedule): `python3 tools/vlog_sync.py --site-only` on this Mac (read-only pull with youtube-manager's sign-in, no API key), then commit and open a PR; the exact steps are at the top of tools/VLOGS.md. A new episode is placed from its title, YouTube's recording location or its playlist until he confirms (`build_vlogs.auto`). To confirm: `python3 tools/vlog_sync.py` (see "YouTube videos" below); it lists every public travel vlog without a confirmed place as a question. Check the place against the video (title, description, the recording location in Studio), add the row, run it again, then `node --test tests/*.test.mjs` (`npm i --no-save playwright-core` once).
- Which videos: public, in a regional travel playlist (`REGIONAL` in `build_vlogs.py`; a new public playlist that is in neither `REGIONAL` nor `OTHER` is a question), not in the Shorts playlist; plus the explainers (a row with `kind: explainer`), shown and marked but never counted as travel vlogs. Private, unlisted and scheduled videos are never stored.
- The base maps come from `/trip/` at run time (`/trip/geo.js`, `/trip/data/world.json`, `/trip/data/us-states.json`), so the shapes and insets match that map. The pins use the site accent, and the states (US map) or countries (world map) with an episode are filled peach (`--land-on`, light and dark, chosen by the owner on 2026-12-07 to stay apart from the gold and orange of /trip/; following the chosen region); the three "who has been" colours of `/trip/` are not used here. The world map is centred on the Pacific (150°E, as Chinese world maps are) and opens framed on the places filmed; numbered pins merge only within one region (US map) or country (world map), and a card is titled by its state, else its region. The big number is always every travel vlog (the number in posts), with the split by country under it.
- Analytics come from `vlogs/track.js`, host-gated like `/trip/` (events `vlogs/open_place/<place>/<from>`, `vlogs/open_group/<us|world>` (a numbered pin), `vlogs/watch_youtube/<video id>/<card|list|area|group>`, `vlogs/locate_video/<id>`, `vlogs/choose_region/<region>`, `vlogs/open_about`, `vlogs/share_copy/<us|world>`). Uses system CJK fonts, so it is outside `tools/cjk_subset.py`.

## Short links (`/m/*`, Worker `workers/trip-links`)

"Get your link" (the maker's only link button; it falls back to copying the long link) in the maker of /trip/ stores one map on a Cloudflare Worker + D1 and gives `https://yizhouyu.dev/m/<id>`; only `yizhouyu.dev/m/*` is routed to it, the rest of the site stays on GitHub Pages. Design, deploy, reading the data, cost: `workers/trip-links/README.md` (中文 + English). Kill switches and clean-up: `workers/RUNBOOK.md`; limits, billing and the Cloudflare rules: `docs/cloudflare-runbook.md` in private-pages.

- The client is scratch-map's `shortLinks` setting (off in the template); `tools/trip_site.js` turns it on at the next `tools/sync_trip.py`. Sync only once the route is live.
- Tests: `cd workers/trip-links && npm ci && npm test` (GitHub Actions `trip-links.yml` runs them when the Worker, `trip/mine.js` or `trip/index.html` change: the Worker decodes maps with `trip/mine.js` and serves `trip/index.html`).
- Never log tokens, names or maps; no IPs stored (hashed with a daily-changing secret). Production steps (D1, deploy, route) only with the owner's OK.

## Feedback (`/api/feedback`, Worker `workers/site-feedback`)

"Feedback / 反馈" on the home page (footer), /trip/, /vlogs/ and /demo/visa/ (About's last line on every width, plus a top-bar text button from 900 px, sized like About); on the visa map each place card's "This rule changed? / 这条规则变了？" opens the rule report for that passport × place. One dialog for all: `assets/feedback.js` (both languages, overlay, nothing moves; Turnstile loaded only when it opens). Messages go to the Worker + D1 `site-feedback`, routed at `yizhouyu.dev/api/feedback*` only. Design: `~/Desktop/main/feedback/design-2026-12-05.md`; deploy, reading (`node tools/fb.mjs`), phase 2: `workers/site-feedback/README.md`; kill switches: `workers/RUNBOOK.md` (limits and rules: private-pages `docs/cloudflare-runbook.md`).

- Sent: the page, short view codes (map, place, identity), language, asset version, device class, the typed text and the optional email. Never the address or its `#` part, names from make mode, the user-agent or the IP. Analytics count only `feedback_open` / `feedback_sent` by kind, never the text.
- /trip/ gets it from scratch-map's `feedback` setting (off in the template; `tools/trip_site.js` sets `{ module: '/assets/feedback.js' }`).
- The daily Orca automation 「反馈每日摘要」 reads new messages (`node tools/fb.mjs new --mark-read`), checks visa reports against their sources and asks him in Chinese; it skips days with nothing new. Its step is in `workers/site-feedback/README.md`.
- Visa reports change the data only after a source was read; approved names go to the visa About's thanks line (`node tools/fb.mjs thanks > …/visa/build/thanks.json`).
- Tests: `node --test tests/feedback.test.mjs` (pages), `cd workers/site-feedback && npm ci && npm test` (Worker; GitHub Actions `site-feedback.yml`). Production steps (Turnstile widget, D1, deploy, route) only with the owner's OK.

## YouTube videos (one catalog)

Every video of the channel the site shows (/vlogs/, the home Vlogs section and its counts, the vlog links on /trip/) is generated from one catalog: `tools/vlog_youtube.json` (pulled from YouTube, never by hand) + `tools/vlog_places.json` (where each episode was filmed, confirmed by him). Full guide: `tools/VLOGS.md`.

- Never hand-edit a video link, thumbnail or the "N travel vlogs" counts; change the catalog and run `python3 tools/vlog_sync.py` (同步视频). `--check` runs in GitHub Actions on every pull request.
- A new episode's place, and its trip when it cannot be worked out, are asked of him, never guessed. Until he answers, /vlogs/ shows it where its own title, recording location or playlist puts it (`auto: 1`), never at a place picked by an agent.
- /trip/ links are written into the rows of his trips in scratch-map's `visited.js` (the template's code knows nothing of the catalog), then published with `tools/sync_trip.py`.
- The daily Orca automation 「YouTube 发布后跟进」 runs `--plan` and asks him about new episodes; its step is in `tools/VLOGS.md`.

## Demos list (`/demo/`)

The list of works, in the soft look (no boxes, round pictures, a faint blue-grey page, three aligned columns; two on phones with picture and title only), one language at a time: EN / 中文 in the nav; first visit follows the browser, the choice is kept in localStorage `demo.lang`, `?lang=en|zh` also works, and a click on a work adds `?lang=` so it opens in the same language (every work reads it first). Without JS the page is English only. Each card carries both languages (`lang="en"` / `lang="zh-Hans"` spans, CSS shows one).

- New works are added by `_tasks/deploy.py` in the demos folder (English and Chinese title, line and tags, plus `--card`); it refreshes the counts and the font subset. Never hand-edit a card's number or the counts.
- The card picture has no words of the page on it (titles, buttons, step names). Where a work's `cover.jpg` (its share picture, left as it is) has words, the list uses `/demo/cards/<slug>.jpg` instead (microwave-works, units, fit, bag, acre since 2027-01-02).

## Chinese fonts (CJK subsets)

Each page loads Noto Sans SC with `&text=<only the glyphs that page uses>` so it stays small and fully static. After editing any page or adding a post, run:

```bash
python3 tools/cjk_subset.py          # rewrites the text= parameter in every page
python3 tools/cjk_subset.py --check  # CI-style check, exit 1 if stale
```

A new page must contain `<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@500;700;900&display=swap&text=" rel="stylesheet">`; the script fills in `text=`. It scans `index.html`, `demo/index.html` and every `blog/**/index.html`.

## Publishing a blog post

Content workflow: the user writes in Google Docs (or pastes content) and attaches images in chat.

1. Fetch the doc: `npx @googleworkspace/cli docs documents get --params '{"documentId": "DOC_ID"}' --format json` (ID is between `/d/` and `/edit`; creds in `~/.config/gws/client_secret.json`; re-auth with `npx @googleworkspace/cli auth login --scopes "https://www.googleapis.com/auth/documents,openid,https://www.googleapis.com/auth/userinfo.email"`).
2. Generate the body HTML with a script from the doc JSON. Do not retype content; preserve hyperlinks (`textStyle.link.url`) as `<a>`.
3. `mkdir blog/posts/<slug>/images`; save `cover.*` (about 1200 px wide) and a ~800 px `cover-thumb.*`, plus any inline images.
4. Copy `blog/posts/cultivation-ai/index.html` to the new slug and follow `blog/BLOG_TEMPLATE.md`: update title/description/tags/date/essay number/cover/"Filed", prev/next links, and replace only the contents of `<div class="post-content">`.
5. Add the entry to `blog/index.html` (newest first, renumber the `no` badges and the count), update the home "Writing" section/"3 essays" counts, and add the new path to the `paths` array in `site.js` (total reads counter). Update "Essay 0N of 0M" and prev/next on the neighbouring posts.
6. Add the post to `sitemap.xml`, run `python3 tools/build_feed.py` and `python3 tools/cjk_subset.py`, then preview locally and check light/dark at 1440 and 390 px.
7. Commit. Push only when the user asks (push deploys to production).

Reading time, view counts, the quote-style paragraphs (a paragraph that is only bold text, not ending in a colon) and Giscus comments are all injected by `site.js`; do not add them by hand. Giscus: repo `yizhouyu/blog-comments`, repo-id `R_kgDOQGKylA`, category `Announcements` (`DIC_kwDOQGKylM4Cw4bj`), mapping `pathname`, theme `preferred_color_scheme`. Moderate at https://github.com/yizhouyu/blog-comments/discussions.

`python3 tools/verify_bodies.py [rev]` confirms each post's body is byte-identical to a git revision (use when re-templating).

## PR previews (Vercel)

Every pull request gets a preview at `https://yizhouyu-site-git-<branch>-yizhou-yus-projects.vercel.app` (Vercel project `yizhouyu-site`, the bot comments the URL on the PR). Production stays on GitHub Pages; Vercel is previews only.

- `vercel.json`: no framework, output = repo root, `X-Robots-Tag: noindex, nofollow` on everything, and `git.deploymentEnabled.master = false` so pushes to `master` never deploy to Vercel.
- `buildCommand` runs `tools/vercel_preview_build.mjs`, which strips the Google tag, Cloudflare beacon and GoatCounter scripts from the served copy of every page (the files in git are untouched). The map pages already count only on their real host (`track.js`).
- Do not point DNS at Vercel; do not add a custom domain to the project.

- Test downloads go to a temp dir; never ~/Downloads. (Browser checks launch Chrome with `downloadsPath` under `/tmp`.)
