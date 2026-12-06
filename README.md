# Yizhou Yu's Personal Website

Software Engineer at Meta. This site is built with vanilla HTML/CSS/JS and hosted on GitHub Pages.

Visit: https://yizhouyu.dev (yizhouyu.github.io redirects there)

Every YouTube video the site shows comes from one catalog: see [tools/VLOGS.md](tools/VLOGS.md) (`python3 tools/vlog_sync.py`).

## PR previews

Pull requests get a Vercel preview URL (commented on the PR by the Vercel bot). Previews are `noindex` and carry no analytics. Production is still GitHub Pages at https://yizhouyu.dev. Details: `.claude/CLAUDE.md`, "PR previews".

Test downloads go to a temp dir; never ~/Downloads. (`tests/*.test.mjs` launch Chrome with `downloadsPath` under `/tmp`.)
