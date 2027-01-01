# Workers runbook: kill switches, clean-up · 紧急开关、事后清理

The steps for every Worker of this site: `trip-links` (short links, `/m/*`) and `site-feedback` (`/api/feedback*`). The plan, the limits and the Cloudflare rules in front of the Workers are in the owner's private notes (private-pages, `docs/cloudflare-runbook.md`).

## 中文摘要

- **紧急开关（从快到彻底）：** ① `npx wrangler deploy --var KILL:1`（`/m/*` 全部回「暂停」，不碰数据库，但仍算请求）；② 在 Dashboard 删掉 `yizhouyu.dev/m/*` 路由（Worker 不再被调用，`/m/*` 变成 GitHub Pages 的 404）；③ Under Attack 模式（整站都会先过一个浏览器检查，最后手段）。静态网站（GitHub Pages）不受影响。
- **反馈（site-feedback）：** `cd workers/site-feedback && npx wrangler deploy --var KILL:1`，或删掉 `yizhouyu.dev/api/feedback*` 路由（反馈框会显示「没发出去」，网站其他部分照常）。
- **事后：** `node tools/admin.mjs newest` 看最新的、`remove <id>` 删、下面有批量删的 SQL；反馈用 `node tools/fb.mjs spam-between <开始> <结束>` 批量标成垃圾，30 天后自动删除。恢复就是反过来做。
- 套餐、额度和 Cloudflare 规则的细节在私有笔记里。

---

## 1. Seeing an attack

- An email from Cloudflare's attack alerts.
- Dashboard → Workers & Pages → Overview: requests per Worker today.
- Dashboard → yizhouyu.dev → Security → Analytics (or Events): blocked requests, top paths, top IPs.
- Dashboard → Storage & Databases → D1 → trip-links → Metrics: rows read and written.
- From the terminal, in `workers/trip-links`: `node tools/admin.mjs stats` (creates/updates/deletes/opens per day), `node tools/admin.mjs newest` (the newest maps and their pictures), `node tools/admin.mjs size`.
- Feedback: in `workers/site-feedback`, `node tools/fb.mjs stats 7` (sent / held / limited / full per day; refused requests are deliberately not counted, so a flood shows only in the dashboard's request numbers and the WAF events) and `node tools/fb.mjs new`.
- Live errors: `npx wrangler tail trip-links` (or `site-feedback`). This needs a fresh `npx wrangler login`, because the current token lacks `workers_tail:read`.

## 2. Kill switches, fastest first (the static site keeps working with every one of them)

| # | Switch | Command / click path | Effect | Undo |
| --- | --- | --- | --- | --- |
| K1 | **KILL flag** | in `workers/trip-links`: `npx wrangler deploy --var KILL:1` | Every `/m/*` address answers a short "paused" page (JSON for the map page's script) without touching D1. **Still counts as Worker requests.** | `npx wrangler deploy` (the `wrangler.toml` value is `"0"`) |
| K2 | **Remove the route** | Dashboard → Workers & Pages → trip-links → Settings → Domains & Routes → `yizhouyu.dev/m/*` → Remove (or: yizhouyu.dev → Workers Routes → Edit → Remove) | The Worker is no longer called. `/m/*` becomes GitHub Pages' 404 and **no Worker requests are used**. The map page's "Get short link" fails politely. | Add the route back: same place → Add route `yizhouyu.dev/m/*`, Worker `trip-links`. Or `npx wrangler deploy` with the `routes` line of `wrangler.toml`. |
| K1f | **KILL flag (feedback)** | in `workers/site-feedback`: `npx wrangler deploy --var KILL:1` | `/api/feedback` answers `503` "busy" at once; the dialog says feedback is paused, try tomorrow. No D1. **Still counts as Worker requests.** | `npx wrangler deploy` (`KILL = "0"` in `wrangler.toml`) |
| K2f | **Remove the feedback route** | Dashboard → Workers & Pages → site-feedback → Settings → Domains & Routes → `yizhouyu.dev/api/feedback*` → Remove | The Worker is no longer called; `/api/feedback` becomes GitHub Pages' 404/405 and uses no Worker requests. The dialog says "Could not send". | Add the route back (same place, `yizhouyu.dev/api/feedback*`, Worker `site-feedback`), or `npx wrangler deploy` with the `routes` line of its `wrangler.toml`. |
| K3 | **Under Attack mode** (emergency only, whole zone) | Dashboard → yizhouyu.dev → Overview → Quick Actions → Under Attack Mode: On | Every visitor of the whole site first passes a browser check. Stops most floods; also slows every real visitor, and breaks link previews in chat apps while on. | Same switch: Off |

When creating the route, set its failure mode to **Fail open** (Dashboard → yizhouyu.dev → Workers Routes → the route → Edit → Request limit failure mode), so that if the account runs out of daily Worker requests, `/m/*` bypasses the Worker instead of showing error 1027.

## 3. Cleaning up afterwards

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

Feedback spam, in `workers/site-feedback`:

```bash
node tools/fb.mjs new                                   # look first
node tools/fb.mjs set <id> spam                         # one message
node tools/fb.mjs spam-between 2026-12-05T18:00 2026-12-05T20:00   # every new or held message in a UTC window
```

Spam and held rows are deleted by the daily clean-up 30 days after they were sent. To delete at once:
`npx wrangler d1 execute site-feedback --remote --command "DELETE FROM feedback WHERE status = 'spam'"`.

## 4. Restoring

1. K3 off (if it was on).
2. Add the route back (K2), or `npx wrangler deploy` (K1 back to `KILL = "0"`).
3. Open a short link and make one from https://yizhouyu.dev/trip/#make. Then run `node tools/admin.mjs stats` to see that today's counts move.
4. Feedback: send one message from https://yizhouyu.dev/ (footer), then `node tools/fb.mjs new` in `workers/site-feedback` shows it; mark it `spam`.
5. If D1 hit its daily limit, writes come back at 00:00 UTC by themselves.
