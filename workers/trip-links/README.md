# trip-links：「做一张自己的地图」的短链接 · Short links for "Make your own map"

中文在前，English below.

---

## 中文

### 它做什么

在 https://yizhouyu.dev/trip/#make 做地图的人，按「获取链接」（制作页唯一的链接按钮），就得到 `https://yizhouyu.dev/m/Ab3dE6fG` 这样的短地址。别人打开它，看到的是这张地图（只读，可以「复制一份来改」；做这张图的人换了设备，打开自己的私人编辑链接就能接着改）。在微信、iMessage、X 里贴出来，预览里有这张图自己的标题（「Ann 和 Bo 去过的地方 · 23 个国家和地区」）和这张图自己的图片。

原来的长链接（`/trip/make/#m=…`）照旧能打开，什么都不上传：服务器连不上或拒绝时，「获取链接」退回复制长链接；按钮下面还有一行不显眼的「改为复制完整链接（不上传）」（`tools/trip_site.js` 的 `fullLink`）。只有按了「获取链接」，这张图才会存到服务器上；按钮下面那行字说明存了什么（这张图、填的名字、预览图；不要账号，不记 IP）。

做图的那个浏览器拿到一个只给它的「钥匙」（token），之后在这个浏览器里的修改，几秒后会自动更新同一个短链接；也能「删除」它，删除后链接显示「这张地图已经被它的作者删除了」。

私人编辑链接：`https://yizhouyu.dev/m/<id>#k=<token>`。钥匙在 `#` 后面，浏览器不会把它发给服务器。页面上可以「复制」或「发给自己」。在别的浏览器打开它，页面先把 `#k=…` 从地址栏去掉，再用现有的 `PUT /m/<id>` 带这把钥匙、原样发一次地图（不带图，所以图不变）来验证钥匙；通过了就把钥匙存进这个浏览器，打开制作页，之后和原来那个浏览器一样能改、能删。Worker 没有改：验证用的就是普通的修改请求（算一次写入）。分享用的链接从来不带钥匙。

### 每个部分

```
yizhouyu.dev/m/*  ──Cloudflare 路由──▶  Worker（src/index.js）  ──▶  D1 数据库（migrations/）
yizhouyu.dev 其他所有地址  ──────────▶  GitHub Pages（静态网站，和以前一样）
```

| 文件 | 做什么 |
| --- | --- |
| `wrangler.toml` | Worker 的配置：名字、数据库、变量（网站地址、KILL 开关）、每天一次的定时任务。 |
| `src/index.js` | 入口和「路由」：看请求的方法和地址，交给下面哪个函数。每个接口在文件开头列着。 |
| `src/validate.js` | 收到的东西先检查再存：地图必须是长链接那种格式，名字不能有控制字符、不能像网址；图片必须是完整的 1200×630 PNG、不超过 450 KB。存的是我们自己重新编码的干净版本。 |
| `src/store.js` | 所有 SQL 都在这里。用 `?1 ?2` 占位符，值从来不拼进 SQL（防 SQL 注入）。 |
| `src/limits.js` | 限流：每个访客每小时最多 10 个新链接、120 次修改；所有人加起来每天最多 100 个新链接、3000 次修改；数据库快满（400 MB）就不再新建。访客用「每天换一次的密钥 + 日期 + IP」的哈希来认，IP 本身不存。 |
| `src/page.js` | `/m/<id>` 的页面：从 GitHub Pages 取 `/trip/` 页面，边传边改 `<head>`（标题、预览、`noindex`、地图本身放进 `<meta name="trip-map">`）。 |
| `src/text.js` | 预览的文字（中英文、一个人/两个人、有没有名字）。 |
| `src/ids.js` | 随机 id（8 位 base62）、token（32 字节）、SHA-256。数据库里只存 token 的哈希。 |
| `migrations/0001_init.sql` | 四张表：`maps`（每个链接一行）、`images`（预览图）、`daily_counts`（每天的总数）、`limits`（限流计数）。 |
| `test/` | 测试：在本地的 workerd（Cloudflare 自己的运行环境）里跑，每次一个全新的数据库。 |
| `tools/admin.mjs` | 你用的小工具：看最新的地图、删一张、看统计、看数据库多大。 |

地图的编码和解码直接用 `../../trip/mine.js`（就是网页自己用的那个文件），所以服务器和网页对一个链接的理解永远一样。

预览图是做图的浏览器画的（和「存图」同一张），跟着地图一起上传。服务器只看文件头（PNG、1200×630、文件完整），不解码，所以几乎不花 CPU，能留在免费额度里。代价是：图是用户上传的，理论上有人能传一张别的 1200×630 图片。限流 + 大小限制 + 你的删除命令兜底。

### 接口

| 请求 | 做什么 | 回答 |
| --- | --- | --- |
| `POST /m/` | 新建（带斜杠：路由 `yizhouyu.dev/m/*` 不包括 `/m` 本身）。表单：`state`（长链接 `#` 后面那段）、`view`（world/us/cn）、`lang`（en/zh）、`image`（PNG，可以没有） | `201 { id, url, token, image }` |
| `GET /m/<id>` | 地图页面 | HTML；删了 `410`，没有 `404` |
| `GET /m/<id>.png?v=…` | 预览图 | PNG（Cloudflare 缓存 10 分钟；图一换，`v` 就换） |
| `GET /m/<id>.json` | 地图数据 | `{ id, state, view, lang, updated, image }` |
| `PUT /m/<id>` | 修改（`Authorization: Bearer <token>`），表单同上；不带图片就保留旧图 | `200` |
| `DELETE /m/<id>` | 删除（同上） | `204` |

错误：`400` 内容不对，`401/403` 没有或不是这个链接的 token，`413` 太大，`429` 这个访客太频繁，`503` 今天所有人加起来太多、或者暂停了。

### 隐私

- 不按按钮就什么都不上传。名字可以不填。
- 不记 IP：限流只存哈希，而且密钥每天换，第二天就对不上了；定时任务每天清掉旧的计数。
- 不打印 token、名字、地图：出错只记错误的种类（比如 `TypeError`），测试里检查了这一点。Workers Logs 关掉了（`[observability] enabled = false`）。
- 统计只有每天的总数：新建、修改、删除、打开（打开是大约数：每分钟最多写一次）。网页的统计把所有短链接页面记成 `/m/`，不记是哪一张。
- 短链接页面带 `noindex`，不进搜索引擎。

### 部署（第一次）

在 `workers/trip-links` 里：

```bash
npm ci                                              # 装依赖（只用于测试和部署）
npm test                                            # 49 个测试
npx wrangler d1 create trip-links                   # 1. 建数据库；把打印出来的 database_id 填进 wrangler.toml
npx wrangler d1 migrations apply trip-links --remote   #    建表
npx wrangler secret put IP_SALT                     #    随便一串长的随机字符（比如 openssl rand -hex 32 的输出）
npx wrangler deploy                                 # 2. 上线 Worker（这时还没有路由，只在 *.workers.dev 上）
# 3. 在 wrangler.toml 里打开 routes 那一行，再 npx wrangler deploy：yizhouyu.dev/m/* 从此交给 Worker
# 4. 在网站仓库根目录：python3 tools/sync_trip.py  （tools/trip_site.js 里已经写好 shortLinks），提交并 push
```

顺序重要：路由生效之前别做第 4 步，否则按钮会对着 GitHub Pages 发请求。

以后改代码：`npm test`，然后 `npx wrangler deploy`。改表结构：新加一个 `migrations/0002_….sql`，`npx wrangler d1 migrations apply trip-links --remote`。

本地试：`.dev.vars` 里写 `PROXY_SITE=1`，在仓库根目录 `python3 -m http.server 8933`，然后 `npx wrangler dev --var SITE_ORIGIN:http://127.0.0.1:8933 --var ALLOWED_ORIGINS:http://localhost:8787`，打开 http://localhost:8787/trip/#make （本地数据库要先 `npx wrangler d1 migrations apply trip-links --local`）。

### 看数据

```bash
node tools/admin.mjs newest        # 最新 20 张：什么时候做的、看哪张图、删了没有、预览图的地址（点开看有没有乱传的图）
node tools/admin.mjs remove <id>   # 删掉一张（和作者按「删除」一样）
node tools/admin.mjs stats         # 最近 14 天每天的新建/修改/删除/打开
node tools/admin.mjs size          # 数据库多大（免费版每个数据库 500 MB）
```

或者直接写 SQL：

```bash
npx wrangler d1 execute trip-links --remote --command "SELECT day, event, n FROM daily_counts ORDER BY day DESC LIMIT 20"
npx wrangler d1 execute trip-links --remote --command "SELECT COUNT(*) FROM maps WHERE deleted_at IS NULL"
```

### 费用

全部在 Cloudflare 免费额度里，不需要 Workers Paid：

| 用到的 | 免费额度（整个账号，每天 UTC 0 点重置） | 这里大约用多少 |
| --- | --- | --- |
| Workers 请求 | 每天 10 万（和 private-pages、weeks-proxy 共用） | 每打开一次短链接 1 次，聊天软件抓预览再 1 次 |
| Worker CPU | 每次 10 ms | 不画图，只查库、改几行 HTML，远低于 10 ms |
| D1 读 | 每天 500 万行 | 每次打开 2 行左右 |
| D1 写 | 每天 10 万行（和 music-review 共用） | 每次新建/修改 4~5 行；有每天上限，最多约 1.5 万行 |
| D1 存储 | 每个库 500 MB，账号共 5 GB | 每张图约 250~300 KB（实测一张标了 4 个地方的图 259 KB），400 MB 时停止新建：约 1400 张 |
| Cache API | 免费 | 预览图缓存 |

超了免费额度不会扣钱：Workers 返回错误（1027），D1 返回错误，直到第二天 UTC 0 点。免费账号要扣钱，必须有人主动绑卡并升级到 Workers Paid。被攻击时怎么办：见 [`../RUNBOOK.md`](../RUNBOOK.md)。

---

## English

### What it does

Someone making a map at https://yizhouyu.dev/trip/#make presses "Get your link" (the maker's only link button) and gets an address like `https://yizhouyu.dev/m/Ab3dE6fG`. Anyone opening it sees that map (read-only, with "Copy & edit" to start their own copy; its maker on another device opens their private edit link to change it). Pasted into a chat app or X, the preview shows the map's own title ("Ann & Bo's travel map · 23 countries & territories") and its own picture.

The long link (`/trip/make/#m=…`) still opens and uploads nothing: when the server can't be reached or refuses, "Get your link" copies the long link instead, and a quiet line under the buttons, "Copy the full link instead (uploads nothing)", is there when `fullLink` is on in `tools/trip_site.js`. The map is stored on the server only when "Get your link" is pressed; the line under the buttons says what is stored (the map, the names typed, a preview picture; no account, no IP).

The browser that made the link gets a token of its own. Later changes made in that browser update the same short link a few seconds later. It can also delete the link, which then says "This map was removed by the person who made it."

The private edit link is `https://yizhouyu.dev/m/<id>#k=<token>`: the token sits after `#`, so browsers never send it. The maker can copy it or send it to themselves. Opened in another browser, the page first takes `#k=…` out of the address bar, then checks the token with the existing `PUT /m/<id>` (the map as it is, no picture, so the picture stays); if it passes, the token is kept in that browser and the maker opens, able to change and delete the link like the first browser. The Worker is unchanged: the check is an ordinary update (one write). The link to share never carries the token.

### The parts

```
yizhouyu.dev/m/*         ──Cloudflare route──▶  Worker (src/index.js)  ──▶  D1 database (migrations/)
everything else on yizhouyu.dev  ───────────▶  GitHub Pages (the static site, unchanged)
```

| File | What it does |
| --- | --- |
| `wrangler.toml` | The Worker's settings: name, database, variables (site address, KILL switch), the daily cron. |
| `src/index.js` | The entry point and the router: method + address → which function answers. Every endpoint is listed at the top. |
| `src/validate.js` | Checks before storing. The map must be in the long link's format; names must not contain control characters or look like a web address. The picture must be a complete 1200×630 PNG of at most 450 KB. What is stored is our own clean re-encoding. |
| `src/store.js` | Every SQL query. Values go in through `?1 ?2` placeholders, never pasted into the SQL text (no SQL injection). |
| `src/limits.js` | Limits. Each visitor gets 10 new links and 120 changes an hour. Everybody together gets 100 new links and 3,000 changes a day, and no new links once the database reaches 400 MB. A visitor is known only by a hash of (daily-changing secret + date + IP); the IP itself is never stored. |
| `src/page.js` | The `/m/<id>` page. It fetches `/trip/` from GitHub Pages and rewrites its `<head>` on the way through: title, preview tags, `noindex`, and the map itself in `<meta name="trip-map">`. |
| `src/text.js` | The preview words: English or Chinese, one person or two, with or without names. |
| `src/ids.js` | Random ids (8 base62 characters), tokens (32 bytes) and SHA-256. Only the token's hash is stored. |
| `migrations/0001_init.sql` | Four tables: `maps` (one row per link), `images` (preview pictures), `daily_counts` (daily totals) and `limits` (rate-limit counters). |
| `test/` | Tests. They run in workerd, Cloudflare's own runtime, locally, with a fresh database each time. |
| `tools/admin.mjs` | The owner's tools: newest maps, remove one, stats, database size. |

The map is decoded and encoded with `../../trip/mine.js`, the same file the page uses, so the server and the page always agree on what a link means.

The preview picture is drawn by the maker's browser (the same picture as "Save image") and uploaded with the map. The server only reads its header (PNG, 1200×630, complete file) and never decodes it, so it costs almost no CPU and everything fits the free plan. The trade-off is that the picture comes from a user: someone could upload some other 1200×630 image. Rate limits, the size cap and your remove command cover that.

### API

| Request | Does | Answer |
| --- | --- | --- |
| `POST /m/` | Create (with the slash: the route `yizhouyu.dev/m/*` does not cover `/m` itself). Form fields: `state` (the part after `#` of the long link), `view` (world/us/cn), `lang` (en/zh), `image` (PNG, optional) | `201 { id, url, token, image }` |
| `GET /m/<id>` | The map page | HTML; `410` once removed, `404` if unknown |
| `GET /m/<id>.png?v=…` | The preview picture | PNG (cached by Cloudflare for 10 minutes; a new picture gets a new `v`) |
| `GET /m/<id>.json` | The map as data | `{ id, state, view, lang, updated, image }` |
| `PUT /m/<id>` | Change it (`Authorization: Bearer <token>`); same form; no picture keeps the old one | `200` |
| `DELETE /m/<id>` | Remove it (same header) | `204` |

Errors:
- `400`: the content is wrong.
- `401` / `403`: the token is missing, or it isn't this link's.
- `413`: the upload is too large.
- `429`: this visitor is going too fast.
- `503`: everybody together made too many today, or short links are paused.

### Privacy

- Nothing is uploaded unless the button is pressed. Names are optional.
- No IP addresses are stored. Rate limits keep only a hash, whose secret changes daily so it can't be matched across days, and the cron clears old counters every day.
- Tokens, names and maps are never logged. Errors are logged by kind only (for example `TypeError`), and a test checks this. Workers Logs is off (`[observability] enabled = false`).
- The only statistics are daily totals of creates, updates, deletes and opens. Opens are approximate, written at most once a minute. The page's analytics count every short-link page as `/m/`, never which map.
- Short-link pages carry `noindex`.

### Deploy (first time)

In `workers/trip-links`:

```bash
npm ci                                              # dependencies (for tests and deploy only)
npm test                                            # 49 tests
npx wrangler d1 create trip-links                   # 1. the database; put the printed database_id into wrangler.toml
npx wrangler d1 migrations apply trip-links --remote   #    the tables
npx wrangler secret put IP_SALT                     #    any long random string (e.g. the output of openssl rand -hex 32)
npx wrangler deploy                                 # 2. the Worker, live on *.workers.dev only (no route yet)
# 3. uncomment the routes line in wrangler.toml and npx wrangler deploy again: yizhouyu.dev/m/* now goes to the Worker
# 4. at the repository root: python3 tools/sync_trip.py (tools/trip_site.js already has shortLinks), commit, push
```

Order matters: don't do step 4 before the route is live, or the button would send its requests to GitHub Pages.

Later code changes: `npm test`, then `npx wrangler deploy`. Table changes: add `migrations/0002_….sql`, then `npx wrangler d1 migrations apply trip-links --remote`.

To try it locally:
1. Put `PROXY_SITE=1` in `.dev.vars`.
2. Serve the repository root with `python3 -m http.server 8933`.
3. Create the local tables: `npx wrangler d1 migrations apply trip-links --local`.
4. Start the Worker: `npx wrangler dev --var SITE_ORIGIN:http://127.0.0.1:8933 --var ALLOWED_ORIGINS:http://localhost:8787`.
5. Open http://localhost:8787/trip/#make.

### Reading the data

```bash
node tools/admin.mjs newest        # the newest 20: when, which view, removed or not, the picture's address (to spot abuse)
node tools/admin.mjs remove <id>   # remove one (the same as its maker pressing Delete)
node tools/admin.mjs stats         # creates/updates/deletes/opens per day, last 14 days
node tools/admin.mjs size          # database size (500 MB per database on the free plan)
```

Or plain SQL:

```bash
npx wrangler d1 execute trip-links --remote --command "SELECT day, event, n FROM daily_counts ORDER BY day DESC LIMIT 20"
npx wrangler d1 execute trip-links --remote --command "SELECT COUNT(*) FROM maps WHERE deleted_at IS NULL"
```

### Cost

Everything fits Cloudflare's free plan; Workers Paid is not needed:

| Used | Free allowance (whole account, resets 00:00 UTC) | Used here |
| --- | --- | --- |
| Workers requests | 100,000/day (shared with private-pages and weeks-proxy) | 1 per short-link open, +1 when a chat app fetches the preview |
| Worker CPU | 10 ms per request | No drawing, only queries and a few rewritten tags: far below 10 ms |
| D1 rows read | 5 million/day | About 2 per open |
| D1 rows written | 100,000/day (shared with music-review) | 4–5 per create or change; daily caps keep it under ~15,000 |
| D1 storage | 500 MB per database, 5 GB per account | 250–300 KB per picture (a real one with four places marked: 259 KB). New links stop at 400 MB: about 1,400 maps |
| Cache API | free | preview pictures |

Going over a free allowance never costs money. Workers answers with an error (1027) and D1 with errors until 00:00 UTC. A free account can only be charged after someone adds a payment method and upgrades to Workers Paid. Under attack: see [`../RUNBOOK.md`](../RUNBOOK.md).
