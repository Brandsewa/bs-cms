# After v1 (not part of the v1 build)

Do not start any of these until v1.0 has shipped. They are listed so v1 code leaves room for them (extension points, tables, flags), not so they get built early.

| Item | Notes / prerequisites already in v1 |
|---|---|
| Plugin system | Manifest (handle, version, core compatibility, dependencies, permissions), namespaced migrations (`plugin:<handle>`), operations/tools/blocks/settings registration, schema-driven admin screens first, runtime-loaded admin bundles second, compatibility check + rollback. v1 already has the event bus, operations registry, block registry and `plugins` table. |
| NGO pack | Campaigns collection template, Donations plugin with a payment-gateway interface (hosted checkout only, signed idempotent webhooks, gateway-managed recurring donations, receipts, refunds). Never handle card data. |
| Theme editor / visual page builder | Possibly Puck or our own on the block registry; layouts stored in our block format. |
| Simplified editor app | Optional separate app for content writers on the same API (v1 already supports limited roles in the main dashboard). |
| Localization | `locale` columns already reserved; add translation workflow, hreflang, per-locale routes, admin languages. |
| Collaboration | Real-time editing needs a persistent service (not shared-hosting friendly); revisit with an optional external service. |
| Live preview side-by-side, review workflows, scheduled releases, SSO, passkeys | |
| GraphQL API | Generated from the same field schemas. |
| In-admin AI assistant | Bring-your-own key, through the job/API layer. |
| NLWeb-style `ask` endpoint, AI citation tracking, CDN analytics import | Behind feature flags. |
| S3-compatible media storage, image CDN | `StorageDriver` interface exists. |
| Multi-site | Not planned; single site per install. |
| Open-sourcing / licensing / marketplace | Decide later; keep dependency licences compatible (recorded in `DEPENDENCIES.md`). |

---

## Post-Page-Builder: True AI-Native Roadmap

Prioritized sequence to execute **after** the visual page builder polish (expanded Bricks-style layout/responsive settings, reusable widgets/sections, and design controls) is complete:

### 1. AI-Native Visual Page Builder Integration
- **Expose `@bs/page-builder` schema to MCP (`bs://page-builder/schema`):** Auto-export all registered components, props, responsive settings, and reusable widget presets so external AI agents know exactly how to compose modern layouts.
- **Component-level validation in `PuckType.php`:** Validate component names and prop shapes against the registered schema rather than accepting arbitrary unknown blocks.
- **Semantic block-level MCP operations:** Add `insert_page_block`, `update_page_block`, `move_page_block`, and `list_page_templates` so agents can edit/insert specific sections without overwriting an entire page's JSON tree.

### 2. Full-Site MCP Operations Parity
- **Draft Preview URL tool (`create_preview_url`):** Generate short-lived preview links via `PreviewTokenService` so agents can share visual draft previews for human sign-off.
- **Branding & Design Tokens operations:** Expose `/admin/branding` tokens (palettes, font pairings, radius, site width) as read/propose operations in `OperationsRegistrar`.
- **Navigation, Site Settings & Forms operations:** Expose `navigation` menus, `site_settings` / crawler policy presets, and `forms` builder/submissions to MCP.
- **Grouped AI Changesets:** Add `batch_id` / `proposal_summary` on `pending_changes` so multi-step agent tasks (e.g., creating pages + updating nav + adding redirects) can be reviewed and approved atomically like a PR.

### 3. Unified AI Studio & BYOK In-Admin Copilot
- **Interactive AI Studio (`admin/src/ai/ai-studio-view.tsx`):** Consolidate `DiffViewer`, draft preview links/iframes, and bulk Approve/Reject actions directly into AI Studio.
- **Page Designer AI Prompt Bar (BYOK):** Generate or refactor a `Section` / layout using registered Bricks-style primitives, reusable widgets, and active branding tokens.
- **Editorial & GEO Assist (BYOK):** Auto-generate image `alt` text on upload, summarize posts into `summary` (Answer Summary), convert prose into `:::faq` / `:::facts` blocks, and suggest internal links via `FULLTEXT` search.

### 4. Public Agentic Web & Self-Correction Loop
- **Public Read-Only MCP (`/mcp/public`):** Opt-in unauthenticated endpoint exposing `search_content`, `get_page`, and `list_collections` over published content.
- **On-the-fly PHP renderer parity:** Ensure `SiteRendererController` serves `/llms.txt`, `/llms-full.txt`, and `.md` twins cleanly even without an Astro `dist/` build.
- **Per-entry GEO/SEO lint feedback on write:** Return per-entry health warnings (missing answer summary, heading skips, missing alt text, uncited facts) in `create_entry` / `update_entry` tool responses so agents self-correct immediately.

---

## Updates, installer and operations — paused 2026-12-03

### Done (latest release: 1.6.2)
- Redesigned four-screen installer (1.4.1).
- Dashboard **Update now** with signed releases, database backup and automatic recovery; used successfully several times on the test site.
- **Updates** page with release history, side panel and **New** menu badge (1.5.0 to 1.6.0); downloads cleaned up after updating (1.5.1).
- `backup:restore` now also removes tables with the site's prefix that were added after the backup (1.6.2).
- Rehearsed on shared hosting: a failed database step rolled back at once; code that could not start recovered by itself after about 3 minutes; restore brought data back exactly.

### Next: split source and releases (agreed to do later, not started)
Goal: make the source repository private while every site keeps updating without any token or per-site setup. Making it private **before** the steps below would silently stop updates on every installed site (a "not found" answer is treated as "no release yet").

1. Owner creates a public `bs-cms-releases` repository and a GitHub token limited to it, saved as an Actions secret (owner enters the token).
2. Pull request: release workflow publishes the signed files and notes to both repositories; change `UpdateCheckService::DEFAULT_REPOSITORY` (also check other uses of the repository name).
3. Release it and update every existing site to that version.
4. Only then make the source repository private.

Also: move server and account details out of tracked docs (they remain in git history), and trim the CI matrix because private repositories have limited free Actions minutes.

Open option: unattended automatic install as an owner opt-in (off by default, after a database-changing update has been tested). Today sites check on their own but install only when the owner clicks.

### Before using the updater on client sites
- Test an update that changes the database on a real host.
- Add Restore to the dashboard (needs SSH today).
- Shorten the outage after a broken update, and tell the owner in the dashboard that a rollback happened.
- Sites on 1.3.0 or earlier need one update by hand.

### Housekeeping
- Rotate passwords; protect the `main` branch.
- Test site: publish a home page, check the cron job in the hosting panel, delete old install folders and zips, prune old backups.
- Reconnect the `bscms` MCP connector with a token from the current install.
- Page builder: Slider rebuild.

---

## Progress — 2027-01-02

### Locked-out admin recovery (pull request 73)
- New command: `php core/bin/bs user:reset-password <email> [--disable-2fa]`. See the troubleshooting section of `docs/deployment-shared-hosting.md`.
- All CI checks passed on the pull request, including the database test for the reset on MariaDB and MySQL.
- It reaches a site only with a release that includes it (latest at the time of writing: 1.12.0).
- After updating a site: set up SMTP so "Forgot password" works, and send a test email.

### Also noted
- The page builder work since 1.6.2 is recorded in `CHANGELOG.md`.
- A local stash, `wip-sim-and-starter-fixes` (2026-10-21), holds unmerged changes to publishing, the hosting simulator and the Astro starter. Kept for review.

