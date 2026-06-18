# CLAUDE.md

Guidance for AI assistants (Claude Code and others) working in this repository.

## What this is

**Lowe's Professional** (`Lowe's Pro`) — an Arabic, right‑to‑left (RTL) **Progressive Web App** for employee management: attendance / check‑in, payroll, leave & requests, tasks, marketing campaigns, finance, and reporting. It is built for an internal team and the entire UI is in Arabic.

There is **no build step, no framework, and no package manager.** The whole application is a single, self‑contained HTML file with inline CSS and vanilla JavaScript. The backend is **Supabase** (Postgres + Auth + Storage), reached directly from the browser via the Supabase JS SDK loaded from a CDN.

## Repository layout

| Path | Purpose |
|------|---------|
| `index_v4.html` | **The current app.** ~12,600 lines. This is what `manifest.json` and `sw.js` point to and what you should edit. |
| `index_v3.html` | Previous version (~5,500 lines). Kept for reference; **do not edit unless explicitly asked.** |
| `manifest.json` | PWA manifest. `start_url` → `index_v4.html`. RTL, Arabic, standalone, navy theme. |
| `sw.js` | Service worker (`lowes-pro-v2`). Cache‑first for local assets, network‑only for external hosts (Supabase, Google Fonts, jsDelivr, qrserver, confetti). Handles push notifications. |
| `icons/` | `icon-192.png`, `icon-512.png` (maskable PWA icons). |

> Note: a sibling repo `lowes-app` (separate checkout) holds a much smaller/leaner variant of the same product against the **same** Supabase backend. Changes here do **not** propagate there.

## Architecture & conventions

### Single-file structure
`index_v4.html` is organized top‑to‑bottom as:
1. `<head>` — meta tags, PWA wiring, CDN script tags, fonts.
2. A large `<style>` block — all CSS, driven by CSS custom properties (`:root`) with a `[data-theme="dark"]` override for dark mode.
3. The DOM — ~32 "screens", each a `<div class="screen" id="screen-...">`. Exactly one is shown at a time via the `.active` class (`.screen{display:none}` / `.screen.active{display:flex}`).
4. A large `<script>` block — ~470 vanilla functions, no modules, all in global scope.

### Navigation model
There is **no router.** Screens are plain divs toggled by adding/removing `.active`. Look for the helper functions that show/hide screens and wraps (e.g. `hideAllWraps`, `goEmp`, `switchSubtab`) rather than expecting URL changes.

### Roles
The app has role‑gated flows. Roles seen in code: `employee`, `manager`, `admin`, `media_buyer`. Entry goes through a role picker → PIN/password login (`enterEmp`, `showLogin`, `doLogin`, `_loginByRole`, `logout`). Sessions are persisted with `saveSession` / `getSession` / `clearSession`.

### Backend (Supabase)
- Client is created once: `const sb = supabase.createClient(SUPA_URL, SUPA_KEY)` (search for `SUPA_URL`).
- `SUPA_KEY` is the **anon/public** key and is intentionally shipped in the client. Row‑Level Security in Supabase is the real access boundary — never assume the client can be trusted.
- Data access is via `sb.from("<table>")...`. Tables in use include (most‑used first): `profiles`, `attendance`, `system_settings`, `campaigns`, `campaign_ads`, `report_ad_results`, `tasks`, `channels`, `requests`, `daily_reports`, `messages`, `alerts`, `finance_ledger`, `attachments`, `monthly_sales_records`, `income`, `expenses`, `notifications`, `performance`, `monthly_payroll`, `leave_requests`, `departments`, `tasks`/`task_*`, `bonuses`, `salaries`, `audit_log`, and others. Grep `\.from("` for the full set.

### External libraries (CDN, no install)
- `@supabase/supabase-js@2` — backend client.
- `xlsx@0.18.5` (SheetJS) — Excel export/import for reports & payroll.
- `canvas-confetti@1.9.2` — celebratory UI effects.
- `Tajawal` Google Font and (in print views) print‑specific styles.
- External services also referenced: `qrserver` (QR codes), Google APIs.

### Offline / PWA behavior
- `sw.js` is the canonical service worker registered via `./sw.js` near the bottom of `index_v4.html`. There are also a couple of inline `data:`‑URL service‑worker registrations earlier in the file — be aware of all of them when changing caching behavior, and keep `CACHE_NAME` / cached asset lists in sync if you change filenames.
- An **offline write queue** is kept in `localStorage` under `offline_queue` and flushed when back online. Preserve this when touching network code.

### Language & direction
- UI text is Arabic; document is `dir="rtl" lang="ar"`. There is a language toggle (`toggleLang`). When adding UI, keep RTL layout and provide Arabic strings consistent with surrounding code.

## Working in this codebase

### Conventions to follow
- **Match the existing style:** compact vanilla JS, function declarations in global scope, terse names, inline event handlers (`onclick="..."`) are common. Mirror the surrounding code rather than introducing a framework, a bundler, or modules.
- Keep everything in the single file — do not split `index_v4.html` into separate JS/CSS files unless explicitly asked.
- Use CSS variables from `:root` (and ensure dark‑mode `[data-theme="dark"]` still looks right) instead of hard‑coded colors.
- New screens follow the `<div class="screen" id="screen-...">` pattern and are activated by toggling `.active`.
- All data access goes through the single `sb` Supabase client and `sb.from("...")`.

### Running / testing
There is no test suite and no build. To run locally, serve the folder over HTTP (a service worker requires a secure/localhost origin) and open `index_v4.html`, e.g.:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000/index_v4.html
```

Because everything talks to live Supabase with the shipped anon key, treat any local run as hitting **real data**. Be careful with writes.

### Security notes
- The anon key in the source is expected to be public; do **not** treat its presence as a leak, and do **not** paste service‑role/secret keys into the client.
- When adding queries, assume RLS enforces per‑role access. Don't build features that depend on hiding data only in the UI.

## Git workflow

- Active development branch for this work: **`claude/claude-md-docs-1ntst7`**. Develop and push here; do not push to `main` without explicit permission.
- Push with `git push -u origin <branch>`; after pushing, open a **draft** pull request if one doesn't already exist.
- Commit messages: clear and descriptive, present tense.
