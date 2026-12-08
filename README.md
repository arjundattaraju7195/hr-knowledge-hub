# HR Knowledge Hub

Static site (no build step). Edit content in `content/topics.json`; the app reads it from Supabase and falls back to that file.
`.github/workflows/sync-supabase.yml` copies it to Supabase (needs the repository secret `SUPABASE_SECRET_KEY`).
`scripts/make-sql.mjs` rebuilds `supabase/setup.sql` for a fresh project.

- Run locally: `python -m http.server 8123` then open http://localhost:8123
- Add a topic: add an entry under `topics`, and its id to a category's `topics` list.
  Give it a `watch` block: `queries` (news searches) and `mustMention` (regex a headline must match).
- Nightly watcher: `scripts/watch.mjs`, run by `.github/workflows/nightly-update.yml`. Free: no AI, no API key.
  It reads Google News feeds and opens a GitHub issue ("Possible update: ...") when new headlines look like a rule change.
  Bring the issue to Claude in chat, confirm against the official text, then update the page.
- Test without posting anything: `node scripts/watch.mjs --dry`

## Interface

- `ui.js`: element builder, icon set, responsive table, toast.
- `app.js`: views (home, benefits, topic, updates), search, routing, loading. Topic grouping is the `GROUPS` list at the top; unlisted topics appear under "More".
- `style.css`: design tokens first (colour, type, spacing, radius, motion), then components. Light and dark themes.
