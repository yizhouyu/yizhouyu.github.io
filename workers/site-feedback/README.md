# site-feedback: the "Feedback / 反馈" form of yizhouyu.dev

The Worker behind the feedback dialog on the home page, `/trip/`, `/vlogs/` and `/demo/visa/` (`/assets/feedback.js`).
Design and decisions: `~/Desktop/main/feedback/design-2026-12-05.md`. Kill switches and clean-up: `../RUNBOOK.md`
(shared with trip-links); limits, billing and the Cloudflare rules are in the owner's private notes.

```
page (dialog, /assets/feedback.js) ─POST /api/feedback (JSON)─▶ Worker site-feedback ─▶ D1 site-feedback
                                                                    │                        ▲
                                     Turnstile siteverify ◀─────────┘                        │
                               Orca digest (node tools/fb.mjs new --mark-read) ──────────────┘
```

## What is stored, and what never is

One row per message: kind (`general` | `visa_rule`), page, view (short codes: map, open place, identity …), language,
asset version, device class, the message, the optional email, and for a visa report the rule (identity, years,
country, what the card said, what the visitor says, source link, optional name for thanks). See `migrations/0001_init.sql`.

The Worker takes `lang` en or zh. A message written in the Spanish dialog of the visa map arrives as `lang: en` with `lang: "es"` among its view codes, so a new page language needs no new Worker version.

Never: the IP address (rate limits use `SHA-256(IP_SALT | UTC day | IP)`, and that table is emptied daily), the
user-agent string, cookies, the URL or its `#` part. Workers Logs is off. Emails are deleted 90 days after a message
is closed, and in any case 180 days after it was sent; spam and held rows go after 30 days (`src/retention.js`).

## Files

| File | What |
| --- | --- |
| `src/index.js` | Routing and the order of checks: KILL, origin, size, fields, honeypot and time, Turnstile, rate limit, daily cap |
| `src/validate.js` | Every field: allowed values, lengths, the view's short codes, https-only source, no links in a thanks name |
| `src/limits.js` | Per visitor per hour and per day; a daily number for everyone (then `held`); a hard daily cap (then 503) |
| `src/turnstile.js` | Turnstile check (`TURNSTILE_SECRET`); the token must come from a page on `ALLOWED_ORIGINS` |
| `src/store.js`, `src/retention.js` | Writes; the daily clean-up (cron 03:23 UTC) |
| `tools/fb.mjs` | Reading and handling feedback from this Mac (below) |
| `test/` | `npm test`: the Worker in workerd with a local D1 (validation, privacy, limits, cap, kill switch, clean-up) |

## Develop and test

```bash
cd workers/site-feedback
npm ci                 # .npmrc sets legacy-peer-deps
npm test
# the whole chain locally: Worker + local D1 + Cloudflare's Turnstile test keys
printf 'IP_SALT=dev-salt\nTURNSTILE_SECRET=1x0000000000000000000000000000000AA\nTURNSTILE_ANY_HOST=1\nALLOWED_ORIGINS=https://yizhouyu.dev http://127.0.0.1:8791\n' > .dev.vars
npx wrangler d1 migrations apply site-feedback --local
npx wrangler dev --port 8787
# in the repo root: python3 -m http.server 8791 --bind 127.0.0.1, then open
# http://127.0.0.1:8791/vlogs/?fbapi=http://127.0.0.1:8787/api/feedback   (on localhost the page uses Turnstile's test site key)
node tools/fb.mjs new --local
```

The pages' side is tested in the repo root: `node --test tests/feedback.test.mjs` (home, vlogs, visa) and in scratch-map
(`tests/make.test.mjs`, the `site.js feedback` setting).

## Going live (each step needs the owner's OK)

Status (checked 2026-12-29): the live route and the Turnstile widget are in place. Steps 2, 3 and 4 were done on
2026-12-05 (database id `3011410b-7bf9-4476-ac74-ee86ca87490a`, region ENAM). The Turnstile widget exists and
`TURNSTILE_SECRET` is set in the Worker (the owner's private notes record the widget, the Cloudflare rules and the
route's settings, and a test message with a real token that got 201); its site key is in `assets/feedback.js`, live since
#25. The steps below stay as the record of how it was set up and for rebuilding it.

1. **Turnstile widget** (owner, dashboard): Cloudflare dashboard → Turnstile → Add widget → name `site-feedback`,
   hostname `yizhouyu.dev`, mode **Managed**, pre-clearance **No** → Create. Put the **site key** into
   `/assets/feedback.js` (`CFG.sitekey`, replacing `TURNSTILE_SITE_KEY`); the **secret key** goes in with
   `npx wrangler secret put TURNSTILE_SECRET`.
2. **Database:** `npx wrangler d1 create site-feedback`, copy the id into `wrangler.toml`, then
   `npx wrangler d1 migrations apply site-feedback --remote`.
3. **First deploy, no route** (unreachable: no route, no workers.dev address): `npx wrangler deploy`, then the secrets
   `npx wrangler secret put IP_SALT` (any long random string, e.g. `openssl rand -hex 32`) and
   `npx wrangler secret put TURNSTILE_SECRET` (step 1).
4. **The route:** uncomment the `routes` line in `wrangler.toml`, `npx wrangler deploy` again. Then set the
   route's failure mode to **Fail open** (dashboard → Workers & Pages → site-feedback → Settings → Domains & Routes →
   the route → Request limit failure mode), so that if the account's daily requests run out, `/api/feedback` falls
   through to GitHub Pages instead of an error page.
5. **Pages:** put the Turnstile site key into `assets/feedback.js` and merge the site PR (assets/feedback.js, home,
   vlogs). Then /trip/: add `feedback: { module: '/assets/feedback.js' },` to `tools/trip_site.js` (after the scratch-map
   PR with the `feedback` setting is merged) and run `python3 tools/sync_trip.py`. Then /demo/visa/: `deploy.py visa`.
   Keep this order: a page must never show the button before `/api/feedback` answers.
6. **Check:** send one message from each page, `node tools/fb.mjs new`, then `node tools/fb.mjs set <id> spam` for the tests.

## Reading feedback (the daily Orca automation)

The Orca automation 「反馈每日摘要」 (id `82f8526d-b5e8-41e3-b620-7459b5381809`, daily 9:15 AM) runs in its own worktree
`~/orca/workspaces/yizhouyu.github.io/feedback-digest` (detached at origin/master, refreshed each run). Its precheck
`node tools/fb.mjs new | grep -q '"id"'` skips the day when nothing is new or held. Change it with `orca automations edit`.

```bash
node tools/fb.mjs new --mark-read     # JSON of everything new or held; emails are not printed, only has_email
node tools/fb.mjs show <id>           # one message with its email, to draft a reply
node tools/fb.mjs set <id> fixed "visa: MEX gc rule, commit abc1234"
node tools/fb.mjs credit <id> on      # the owner approved the reporter's name
node tools/fb.mjs thanks > ~/Desktop/main/demos/visa/build/thanks.json   # then build_data.py + deploy
node tools/fb.mjs stats 7
```

The automation summarises in Chinese: counts, each message (page, view, language, text, whether an email was left),
visa reports grouped by passport × country with "page says / reporter says / source says" (it opens the source link
and the official page and drafts the change in `build/gc_rules.json`, `build/visa_rules.json` or the passport row).
Nothing in the visa data changes on a report alone: only on a source that was read. It skips the run when nothing is new.

## Phase 2: an admin view on private.yizhouyu.dev

Not built. The private-pages Worker (`~/Desktop/private-pages`, Google sign-in) can read this database with one more
binding in its `wrangler.jsonc`:

```jsonc
"d1_databases": [
  { "binding": "DB", "database_name": "music-review", "database_id": "c5ca2716-…" },
  { "binding": "FEEDBACK", "database_name": "site-feedback", "database_id": "<id from step 2>" }
]
```

D1 bindings work across Workers of the same account. The admin page should only read, and use `UPDATE feedback SET
status / note / credit_ok`, the same three things `tools/fb.mjs` changes.
