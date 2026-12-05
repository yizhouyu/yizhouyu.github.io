# Workers runbook: attacks, limits, billing · 被攻击、额度、费用

One runbook for every Worker of this site. `trip-links` (short links, `/m/*`) wrote the first version. `site-feedback` (`/api/feedback*`) adds its own sections where marked, and shares the one rate-limiting rule below.

## 中文摘要

- **不会被偷偷扣钱。** 这个账号是免费版（网站 zone 已确认是 Free；Workers 套餐这把钥匙读不到，请在 Dashboard 看一眼，见下文）。免费版超了每天的额度，请求就**报错到第二天 UTC 0 点**（美西下午 4/5 点），不会自动转成付费。要扣钱，必须有人绑卡并主动升级到 Workers Paid。
- **最大的风险不是钱，是额度。** 整个账号每天 10 万次 Worker 请求，`/m/*`、`/api/feedback*`、`private.yizhouyu.dev`（private-pages）和 `/weeks*`（weeks-proxy）**共用**。有人狂刷 `/m/*`，最坏情况是当天剩下时间这几个 Worker 都打不开。**静态网站（GitHub Pages）不受影响。**
- **挡在 Worker 前面的（不算额度）：** Cloudflare 自动的 DDoS 防护（一直开着）；加一条 WAF 限流规则（免费版只能有 1 条，两个 Worker 共用，见下文规则 R1）；加一条自定义规则挡掉没有本站 Origin 的写请求（规则 C1）。这把 wrangler 钥匙没有改 WAF 的权限，所以规则还没加，下面写了 Dashboard 里点哪里。
- **Worker 自己的限制：** 每个访客每小时、所有人每天都有上限；被拒的请求不写数据库；数据库到 400 MB 就不再新建。洪水写不满 D1。
- **紧急开关（从快到彻底）：** ① `npx wrangler deploy --var KILL:1`（`/m/*` 全部回「暂停」，不碰数据库，但仍算请求）；② 在 Dashboard 删掉 `yizhouyu.dev/m/*` 路由（Worker 不再被调用，`/m/*` 变成 GitHub Pages 的 404，不算额度）；③ Under Attack 模式（整站都会先过一个浏览器检查，最后手段）。
- **事后：** `node tools/admin.mjs newest` 看最新的、`remove <id>` 删、下面有批量删的 SQL；恢复就是反过来做。

---

## 1. Billing: what was verified (2026-12-05)

Checked read-only with the wrangler OAuth token (account `e2b6fce42fbe38f52e35b250c5e125bf`), and against Cloudflare's docs of that date:

| Question | Answer | How it was checked |
| --- | --- | --- |
| Zone plan of yizhouyu.dev | **Free Website** | `GET /zones?name=yizhouyu.dev` → `plan.name = "Free Website"` |
| Workers plan (Free or Paid) | **Not readable with this token** (needs billing scope). R2 has never been turned on, which needs a payment method. That points to Free but doesn't prove it. | `GET /accounts/…/subscriptions` → authentication error |
| Workers on the account | `private-pages` (private.yizhouyu.dev), `weeks-proxy` (route `yizhouyu.dev/weeks*`); `trip-links` once deployed | `GET /accounts/…/workers/scripts`, `GET /zones/…/workers/routes` |

**The owner should confirm the Workers plan once:** Dashboard → Workers & Pages → Plans (it says "Free" or "Paid"). Or: Manage Account → Billing → Subscriptions (no "Workers Paid" line = Free).

What happens at a limit, per the docs (`developers.cloudflare.com`: workers/platform/limits, d1/platform/pricing, workers-ai/platform/pricing):

| Product (Free) | Daily allowance (whole account, resets 00:00 UTC) | At the limit |
| --- | --- | --- |
| Workers requests | 100,000 | Error **1027** until the reset. A route set to *fail open* bypasses the Worker instead: for `/m/*` that means GitHub Pages' 404. |
| Worker CPU | 10 ms per request | That request fails |
| D1 | 5 M rows read, 100 k rows written, 500 MB per database, 5 GB total | Queries return errors until the reset. Full storage blocks writes until data is deleted. |
| Workers AI | 10,000 neurons | Errors ("upgrade to Workers Paid") |

**Can a free account start being charged on its own? No.** Every one of these limits errors on Free. Charges only begin after someone adds a payment method and buys Workers Paid ($5/month). After that upgrade, usage above the included amounts is billed with no cap. If the account is ever upgraded, turn on Notifications → "Usage Based Billing" (Pay-as-you-go accounts only) and keep the in-Worker caps below.

## 2. What protects what

```
visitor ─▶ Cloudflare edge: automatic DDoS protection ─▶ WAF custom rules (C1) ─▶ WAF rate limiting (R1) ─▶ Worker (counts against 100k/day) ─▶ D1
                     (always on, free)                    (proposed)                  (proposed)               in-Worker limits (below)
```

Anything stopped before the Worker doesn't count against the 100,000 daily requests.

### 2.1 Rules to add before the Worker (not added yet: the token has no WAF permission)

The wrangler OAuth token has `zone (read)` and `workers_routes (write)` only. Reading or editing WAF rulesets is refused (`GET /zones/…/rulesets` → authentication error), so no rule was added and nothing on the zone was changed. Add them in the dashboard as follows.

**Free plan limits (docs, waf/rate-limiting-rules and waf):** **one** rate-limiting rule per zone. It can match on the path only, counts per IP, has a 10-second window and blocks for 10 seconds. Custom rules: a handful (the dashboard shows how many are left). **Bot Fight Mode is zone-wide and cannot be limited to a path or skipped by any rule**, so it would also challenge the static site and the `fetch` calls of the maps. It is **not** recommended here.

**R1: the one rate-limiting rule, shared by every Worker path**

- Dashboard: yizhouyu.dev → Security → Security rules → Create rule → Rate limiting rule (older dashboards: Security → WAF → Rate limiting rules → Create rule)
- Name: `Workers paths: 10 requests per 10 s per IP`
- If incoming requests match → Edit expression:
  ```
  (http.request.uri.path eq "/m") or starts_with(http.request.uri.path, "/m/") or starts_with(http.request.uri.path, "/api/feedback")
  ```
- With the same characteristics: IP. When rate exceeds: **10** requests per **10 seconds**. Then take action: **Block**, for 10 seconds.
- Why 10: opening a short link is 1 request, and a chat app's preview adds about 2. The maker's browser saves at most once every 2.5 s, so 4 per 10 s. 10 is well above people and stops bursts. It still lets one IP make 86,400 requests a day, so it is a brake, not a wall. The kill switches below are the wall.
- site-feedback: **extend this expression; don't add a second rule** (Free allows only one).
- Turn off: the rule's toggle in the same list, or Delete. Nothing else depends on it.

**C1: writes to the short links only from this site (trip-links)**

- Dashboard: yizhouyu.dev → Security → Security rules → Create rule → Custom rule (older: Security → WAF → Custom rules)
- Name: `trip-links: writes need the site's Origin`
- Expression:
  ```
  (http.request.uri.path eq "/m" or starts_with(http.request.uri.path, "/m/")) and http.request.method in {"POST" "PUT" "DELETE"} and not any(http.request.headers["origin"][*] eq "https://yizhouyu.dev")
  ```
- Action: **Block**.
- Why: a browser always sends `Origin` on these requests, so the map page is never blocked. A script flooding `POST /m` without the header is stopped before the Worker. (The Worker checks the same thing itself, but only after the request has counted.) If the editor refuses the header field on Free, leave this rule out: the Worker's own check stays.
- Turn off: its toggle, or Delete.

**Notifications (free):** Dashboard → Notifications → Add → **HTTP DDoS Attack Alert** (all plans: Cloudflare mitigated an HTTP attack of more than 100 requests per second) → email.

### 2.2 Limits inside the Worker

**trip-links** (`workers/trip-links/src/limits.js`):

| Limit | Value | When exceeded |
| --- | --- | --- |
| New links per visitor (hashed IP) per hour | 10 | `429`, nothing written |
| Changes + removals per visitor per hour | 120 | `429`, nothing written |
| New links per day, everybody | 100 | `503` "try again tomorrow", nothing written |
| Changes + removals per day, everybody | 3,000 | `503`, nothing written |
| Database size | 400 MB (of 500) | no new links (`503`); changes and removals still work |
| Upload size | 450 KB picture, ~466 KB request | `413` |
| After any unexpected error (for example D1 over its daily limit) | 60 s | that copy of the Worker answers `503` "busy" without touching D1 |

Every check reads before it writes, so a refused request costs D1 reads only (5 M a day) and no writes (100 k a day). A day's worst case is about 100 maps × 450 KB ≈ 45 MB, so a flood cannot fill D1. Visits are written to `daily_counts` at most once a minute per copy of the Worker, not once per visit.

**site-feedback**: *(to be added by the site-feedback Worker)*

## 3. Seeing an attack

- An email from the HTTP DDoS Attack Alert (if turned on, see above).
- Dashboard → Workers & Pages → Overview: requests per Worker today. Near 100,000 means trouble for every Worker on the account.
- Dashboard → yizhouyu.dev → Security → Analytics (or Events): blocks by R1 / C1, top paths, top IPs.
- Dashboard → Storage & Databases → D1 → trip-links → Metrics: rows read and written.
- From the terminal, in `workers/trip-links`: `node tools/admin.mjs stats` (creates/updates/deletes/opens per day), `node tools/admin.mjs newest` (the newest maps and their pictures), `node tools/admin.mjs size`.
- Live errors: `npx wrangler tail trip-links`. This needs a fresh `npx wrangler login`, because the current token lacks `workers_tail:read`.

## 4. Kill switches, fastest first (the static site keeps working with every one of them)

| # | Switch | Command / click path | Effect | Undo |
| --- | --- | --- | --- | --- |
| K1 | **KILL flag** | in `workers/trip-links`: `npx wrangler deploy --var KILL:1` | Every `/m/*` address answers a short "paused" page (JSON for the map page's script) without touching D1. **Still counts as Worker requests.** | `npx wrangler deploy` (the `wrangler.toml` value is `"0"`) |
| K2 | **Remove the route** | Dashboard → Workers & Pages → trip-links → Settings → Domains & Routes → `yizhouyu.dev/m/*` → Remove (or: yizhouyu.dev → Workers Routes → Edit → Remove) | The Worker is no longer called. `/m/*` becomes GitHub Pages' 404 and **no Worker requests are used**. The map page's "Get short link" fails politely. | Add the route back: same place → Add route `yizhouyu.dev/m/*`, Worker `trip-links`. Or `npx wrangler deploy` with the `routes` line of `wrangler.toml`. |
| K3 | **Under Attack mode** (emergency only, whole zone) | Dashboard → yizhouyu.dev → Overview → Quick Actions → Under Attack Mode: On | Every visitor of the whole site first passes a browser check. Stops most floods; also slows every real visitor, and breaks link previews in chat apps while on. | Same switch: Off |

When creating the route, set its failure mode to **Fail open** (Dashboard → the route → Request limit failure mode). If the account runs out of daily Worker requests, `/m/*` then bypasses the Worker instead of showing error 1027.

## 5. Cleaning up afterwards

In `workers/trip-links`:

```bash
node tools/admin.mjs newest 50                 # what was made, with the picture links
node tools/admin.mjs remove <id>               # one map: its page then says "removed", its picture is deleted
```

Many at once, for example everything made between two times (UTC, in milliseconds; `date -u -j -f "%Y-%m-%d %H:%M" "2026-12-05 18:00" +%s000` gives one on a Mac):

```bash
npx wrangler d1 execute trip-links --remote --command "UPDATE maps SET state = NULL, deleted_at = strftime('%s','now') * 1000 WHERE created_at BETWEEN <from> AND <to> AND deleted_at IS NULL"
npx wrangler d1 execute trip-links --remote --command "DELETE FROM images WHERE id IN (SELECT id FROM maps WHERE deleted_at IS NOT NULL)"
```

A removed picture can stay in Cloudflare's cache for up to 10 minutes in the data centres that already served it.

## 6. Restoring

1. K3 off (if it was on).
2. Add the route back (K2), or `npx wrangler deploy` (K1 back to `KILL = "0"`).
3. Open a short link and make one from https://yizhouyu.dev/trip/#make. Then run `node tools/admin.mjs stats` to see that today's counts move.
4. If D1 hit its daily limit, writes come back at 00:00 UTC by themselves.
