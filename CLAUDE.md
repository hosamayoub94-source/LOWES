# CLAUDE.md

Guidance for AI assistants (Claude Code and others) working in this repository.

## What this is

**Lowe's Professional** (`Lowe's Pro`) — an Arabic, right‑to‑left (RTL) **Progressive Web App** for employee management: attendance / check‑in, payroll, leave & requests, tasks, marketing campaigns, finance, and reporting. It is built for an internal team and the entire UI is in Arabic.

There is **no build step, no framework, and no package manager.** The whole application is a single, self‑contained HTML file with inline CSS and vanilla JavaScript. The backend is **Supabase** (Postgres + Auth + Storage), reached directly from the browser via the Supabase JS SDK loaded from a CDN.

## Product & business context

**Company:** LOWE'S Professional — a Turkey‑based skincare/beauty brand selling in **Syria (primary market 2026), Turkey, and the Gulf**. Channels: direct online (Meta/TikTok → WhatsApp orders), field reps, and pharmacies/beauty centers. Three currencies are in play everywhere — **SYP, USD, TRY** — and the app handles all three.

**Related projects (all on the same Supabase backend):**
- **`lowes-app-web` — the live production staff app** (React 18 + Vite + Supabase, deployed on Vercel). This is the current/canonical product; its own technical docs (`HANDOFF.md`, `PRD.md`, `CLAUDE.md`) live in that repo.
- `LOWES/index_v4.html` (this repo) and the sibling `lowes-app` — single‑file HTML variants/prototypes of the same product. Treat as **secondary** unless told otherwise.
- A central business knowledge base ("Cowork") holds the brand/sales/ops source‑of‑truth docs (kept outside these repos).

**Roles map to a real org:** `admin` (owner/leadership), `manager` (team leads — Syria under a GM, Turkey under the COO), `employee` (sales reps, packing, etc.), `media_buyer` (ads/social). Social/media staff turn over often → each person gets their **own** account + role (no shared accounts); accounts are **disabled, not deleted**, when someone leaves (preserves the audit trail).

**Sales / commission domain** (drives `commissions` / `commission_*`, `employee_kpis`, `bonuses`, `consignments`, `price_violations`, `mystery_shopper`): a 4‑level rep ladder (Junior → Active → Professional → Area Agent) with tier pricing, monthly targets, and volume/collection/retention/new‑client bonuses, scored on a 100‑point monthly KPI card. **One fixed price per market** — undercutting is penalized, which is why `price_violations` / `mystery_shopper` exist.

**Brand vs. app colors (watch out):** the official brand identity is **gold `#C9A646` + black + cream** (luxury). The app UI uses **navy/teal**. For anything customer‑facing the app generates (invoices, payment receipts, exports), use the **gold brand identity**, not the app's navy/teal.

**Lozy** (`lozy_chats` / `lozy_knowledge`) is the in‑app AI assistant ("بوت لوزي"): per‑user chat history plus a knowledge base staff teach it (also powers an accounting helper and a social‑media studio).

> ⚠️ Business source docs contain secrets (login emails, ad‑account IDs, WhatsApp numbers, temporary staff PINs, MERSİS). **Never commit those to any repo** — keep only the non‑sensitive context above.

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
- Client is created once: `const sb = supabase.createClient(SUPA_URL, SUPA_KEY)` (search for `SUPA_URL`, ~line 3160).
- `SUPA_KEY` is the **anon/public** key and is intentionally shipped in the client. Row‑Level Security in Supabase is the real access boundary — never assume the client can be trusted.
- Data access is via `sb.from("<table>")...`. The app references ~50 tables; grep `\.from("` for the exact set this file touches.

### Data model (Supabase)
The Supabase project is a **large shared ERP/CRM backend (~110 tables)** that has grown well beyond attendance. `index_v4.html` only uses a **subset** of it — many domains below exist in the DB but are touched lightly or not at all by this file (they may be served by other clients/edge functions or are work‑in‑progress). When adding a feature, prefer an existing table over inventing one, and confirm the table is actually wired into this file.

Key facts before you query:
- **`profiles` is the central identity/user table** — not `employees`. It holds `pin`, `password`, `role_type`, per‑user permission overrides (`extra_permissions` / `denied_permissions` JSONB), provisional vs. confirmed sales figures, shift/geofence settings, `face_descriptor` (biometric), MLM fields, etc. `employees` is a small **legacy** table (`id, name, team, pin, is_active`) — don't build new logic on it.
- **Schema drift / migrations:** some names in older code paths are stale. Finance moved from `finance_ledger` → **`accounting_entries`** (note the `finance_ledger_migrated_20260607` snapshot), and ad campaigns moved to **`campaigns`** (note `ad_campaigns_backup_20260607`). Backup/migration tables are suffixed `_backup_*`, `_bak_*`, `_archive`, `_migrated_*` — **treat them as read‑only snapshots, never write to them.**
- `system_settings` is a generic key/value store (`key, value`); `app_settings` / `alert_rules` / `commission_config` / `bonus_settings` hold typed singleton config rows.

Tables by domain (most relevant to this app first):
- **HR / attendance:** `profiles`, `employees` (legacy), `departments`, `shifts`, `shift_schedule`, `shift_partners`, `attendance` (the one this app writes), `attendance_records` / `attendance_events` / `break_sessions` (newer normalized model), `leave_requests`, `leave_balances`, `requests`, `employee_requests`, `advance_requests`, `user_sessions`.
- **Payroll & finance:** `monthly_payroll`, `payroll_runs`, `payroll_entries`, `employee_salary_settings`, `salary_deductions`, `bonuses` / `bonus_settings`, `commissions` / `commission_*`, `accounting_entries` / `accounting_categories` / `accounting_channels`, `income`, `expenses`, `exchange_rates`, `withdrawals`.
- **Marketing / daily sales reports:** `campaigns`, `campaign_ads`, `channels` / `sales_channels`, `daily_reports`, `report_ad_results`, `report_other_sales`, `ad_daily_logs`, `ad_results`, `daily_sales_*`, `delivery_results`, `monthly_sales_records`, `partnerships` / `partnership_requests` / `employee_partnerships`.
- **CRM / sales pipeline:** `customers`, `crm_clients`, `crm_visits`, `leads`, `deals`, `pipelines` / `pipeline_stages`, `followups`, `deal_activities`, `sales_notes`, `customer_*`, `territories`, `consignments`, `mystery_shopper`, `price_violations`.
- **Orders / fulfillment / inventory:** `orders`, `order_status_history`, `online_stores`, `sales_orders` / `sales_order_items`, `purchase_orders` / `purchase_order_items`, `products` / `product_variants` / `product_economics` / `categories`, `warehouses` / `wh_*` / `stock_levels` / `stock_movements` / `inventory_adjustments`, `shipments` (incl. Yurtiçi cargo integration on `orders`).
- **Tasks / projects:** `tasks`, `task_subtasks`, `task_comments`, `task_activity`, `task_timeline`, `task_points`, `projects`, `project_members`.
- **Performance / gamification:** `performance`, `performance_reviews`, `performance_scores`, `employee_kpis`, `badges` / `employee_badges` / `seller_badges`, `challenges` / `challenge_progress`, `quiz_*` (daily quizzes & certifications).
- **Comms / files:** `messages`, `announcements`, `notifications`, `alerts`, `chat_*` (full chat: rooms, members, messages, reactions, pins, join‑requests), `files` / `file_*`, `attachments`.
- **AI assistant ("Lozy"):** `lozy_chats` (per‑user conversation history) and `lozy_knowledge` (facts staff teach the assistant). Treat as the in‑app AI helper's storage.
- **Security / audit:** `activity_logs` (tamper‑evident — `checksum` + `prev_entry_id` form a hash chain, plus IP/device), `audit_log` (before/after JSONB diffs), `network_audit`, `otp_codes`, `push_subscriptions`, `backup_log`, `analytics_snapshots`.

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
