# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.12.0] — 2027-01-02

### Added
- **Section Copy & Paste Clipboard:** Added versioned clipboard helpers (`buildSectionClipboardPayload`, `parseSectionClipboardPayload`, `instantiateSectionFromPayload`) in `@bs/page-builder` and persistent cross-page clipboard sync in `admin/src/entries/section-clipboard.ts` (`localStorage` + best-effort system clipboard + same-tab and cross-tab events).
- **Section Toolbar Copy & Paste Actions:** Added **Copy** and **Paste** actions to the `Section` floating `ActionBar` alongside the existing **Copy/Duplicate to Page** modal, plus a **Paste Section** banner in the drawer bridge so copied sections can be pasted onto existing or brand-new empty pages. Newly duplicated/pasted sections are automatically selected with fresh unique IDs and deduplicated `customId` values.

### Fixed
- **Row Layout Equal Width Distribution & Custom Sizing Overrides:** Added `hasCustomFlexSize` in `@bs/page-builder` (`layout-common.ts`) and mirrored it in `core/src/Site/PuckRenderer.php` (`layoutClasses`). Direct children of `.bs-layout--row` share available width equally minus gaps without overflow, while elements with explicit custom `width` (other than `auto` or `100%`), `flexBasis`, `flexGrow`, or `flexShrink` receive `.bs-has-custom-size` (`flex: 0 0 auto;`) so manual sizing overrides take effect across builder, preview, and live frontend.
- **Legacy `width: 100%` Compatibility:** Treated `width: 100%` as non-custom across `Section`, `Container`, and `Block` so existing saved pages preserve expected class markup and continue distributing equally inside Row layouts.

## [1.11.0] — 2026-12-31

### Added
- **Copy Section:** Added `CopySectionModal` and `cloneSectionSubtree` helpers in the Page Builder ActionBar to duplicate sections in place (including nested containers, blocks, widgets, styles, layout, and settings with fresh unique IDs), copy sections to other existing pages, or create new draft pages from a section.
- **Canvas Width Control:** Added a **Canvas** width selector (`Full width`, `1440px`, `1280px`, `1200px`, `1024px`, `768px`, `375px`, and custom px input) beside the desktop/tablet/mobile switcher to dynamically resize and center the editor canvas without changing website content width or saved page settings.
- **Global Theme Color Palette in Color Pickers:** Added `ThemePaletteProvider` and `BrxColorPicker` displaying site branding and page theme colors as one-click swatches inside every Page Builder color picker.
- **Accordion Rich-Text Editor & Style Variations:** Added a dependency-free `RichTextEditor` (headings, bold, italic, bullet/numbered lists, line breaks, HTML source toggle), sanitized rich-text rendering in React and PHP, and 5 accordion style variations (`bordered`, `separated`, `minimal`, `filled`, `flush`).
- **Line Height & Letter Spacing Controls:** Added interactive slider + input controls for line height and letter spacing across `BricksTextInspector`, `BricksLayoutInspector`, `Button`, and `ThemePluginPanel`.

### Fixed
- **Background Images & Image Scaling:** Defaulted URL background images to `contain`, `no-repeat`, and `center center` in both React and PHP renderers; updated `.bs-image__img` to preserve natural dimensions (`max-width: 100%; width: auto; height: auto;`) and removed a duplicate Visual Grid Builder block from the Background inspector.
- **Global Site Width (`1200px`):** Standardized default site max-width to `var(--site-width, 1200px)` across containers, theme presets, `PageLayout.php`, `brand.ts`, and `tokens.css`, and synced global `branding.site_width` into the editor canvas.
- **Equal Column Layout:** Cleared `defaultBlockSettings.width` and added `.bs-layout--row` rules so flex row child blocks share available container width equally in both the builder and live site.
- **Sidebar Min/Max Resizing:** Clamped Puck left (`240px–420px`) and right (`300px–520px`) sidebars with `minmax(0, 1fr)` center canvas sizing to prevent squeezed controls or overlapping panels.
- **Button Alignment Parity:** Enabled `inline: true` with `dragRef` on `Button` so alignment matches between the builder canvas and live preview.
- **Immediate Manual Font-Size Changes:** Normalized bare numeric `fontSize` and `letterSpacing` inputs to `px` across React, PHP, and responsive CSS generation.
- **Default Spacing `0`:** Set default padding, margin, and gaps to `0` across layout and content widgets while preserving legacy saved `gap` values.
- **Image Upload Option:** Added `initialTab` support to `MediaPickerModal` and restored explicit **Upload** buttons alongside **Media library** / **Replace** in `MediaImageField` and background image controls.
- **Custom CSS / Class Removal:** Removed custom CSS and custom class settings from widget inspectors and field definitions while keeping existing saved classes rendering safely.

## [1.10.1] — 2026-12-31

### Fixed
- **Slider Logo Carousel Scaling & Alignment:** Set default Slider height to `120px` with `auto` aspect ratio, `slidesPerView: 5`, `contain` fit, transparent background, and hidden text by default. Switched `.bs-slider__img` to `width: auto; height: auto; max-width: 100%; max-height: 100%; object-fit: contain;` so logos never upscale beyond their natural dimensions, centered slides horizontally and vertically, preserved explicit `cover` mode via `.bs-slider--fit-cover`, and added responsive slide-per-view clamps on tablet (`<= 1024px`: max 3) and mobile (`<= 640px`: max 2) with full PHP `PuckRenderer` parity.
- **Security:** Upgraded `ws` from `8.23.1` to `8.23.4` in `package-lock.json` to resolve high-severity DoS advisories.

## [1.10.0] — 2026-12-30

### Added
- **Slider Height, Text Positioning & Background Controls:** Added optional fixed `height`, `auto` aspect ratio, `slidesPerView` `1–6` (supporting 5–6 logo rows), `backgroundColor` (e.g. `transparent`), `textPosition` (`below`, `above`, `overlay-top`, `overlay-center`, `overlay-bottom`, `left`, `right`, `hidden`), and `textAlign` (`left`, `center`, `right`) with full PHP `PuckRenderer` parity.
- **Interactive Carousel Drag & Navigation:** Added desktop mouse drag-to-slide (with click suppression and image drag prevention), keyboard Left/Right arrow navigation, scroll-position sync, and multi-slide `maxIndex` looping in `embed.js`.

### Fixed
- Outer Slider logos no longer overlap Prev/Next arrow buttons when controls are enabled.
- Puck radio toggle groups in the Page Builder dark theme now use compact `26px` height, dark hover/active colors, and equal four-sided padding across all widget settings.
- Added missing Puck dark semantic tokens (`--puck-color-interactive-soft*`, `--puck-color-interactive-neutral-hover`, `--puck-field-*`, `--puck-iconbutton-*`) so `ArrayField` items (hover, active, selected, drag handle, copy/delete/add buttons) maintain consistent dark contrast.
- Portaled `BrxSelect` dropdown options now display labels and checkmarks cleanly side by side instead of stacking vertically.
- Upgraded `phpmailer/phpmailer` from `v7.4.0` to `v7.5.3` to resolve `GHSA-p23h-7qxh-jj2j`.

## [1.9.0] — 2026-12-19

### Added
- **Header & Footer Settings + Live Canvas Preview:** Dedicated **Header** sidebar plugin with Header Strip (announcement bar), Header, and responsive Footer customization (`columns`, `showBrand`, colors, link/hover colors, max width, padding, copyright text), previewed directly inside the Page Builder canvas and rendered on the live site.
- **Reusable Slider Element:** Multi-slide CSS Scroll Snap `Slider` widget with Media Library image picker, captions/links, `slidesPerView`, aspect ratio, object-fit, gap, arrows, dots, and autoplay—with full PHP `PuckRenderer` parity.
- **Media Library & Background Controls:** Upload / Media Library picker, thumbnail preview, and 9-point Background Position preset grid in Layout Inspector, plus multiple-file uploads in a single operation in both Media Library and Media Picker Modal.
- **DM Sans & Fira Sans Fonts:** Added to the Page Builder font library, theme stacks, Google Fonts loader (weights `100`–`900`), and updated CSP headers (`style-src` / `font-src`).
- **Responsive Row & Column Gap:** Replaced generic Flex Gap control with separate responsive Row Gap and Column Gap controls across React, responsive CSS, and PHP `PuckRenderer`.
- **Enhanced Button & Icon Styling:** Button now supports colors, typography, font weight, border, radius, padding, dimensions, hover states, and box shadow; Icon container defaults to `150 × 150 px` with independent width and height controls.

### Fixed
- Background images failing to render on the frontend due to double-quote collision inside `style="..."` (`url('...')` in `PuckRenderer`).
- Hero Slider applying a default overlay color instead of rendering overlays only when explicitly configured.
- Clicking an already-active sidebar tab (Blocks, Outline, Theme, Header) unexpectedly collapsing the left panel in the Page Builder, plus compact tab layout and dark-theme active styling.
- Overlapping close button and tabs in `MediaPickerModal`.

## [1.8.0] — 2026-12-10

### Added
- **Page Designer Theme Tab** (between **Blocks** and **Outline**): curated theme presets, light/dark color palettes with live WCAG contrast badges, breakpoint-aware typography (`H1`–`H6` & body), layout/spacing, shapes/surfaces, and JSON import/export with live canvas and PHP `PuckRenderer` parity.
- **Visual Grid Builder** in **Layout & Flexbox** (Columns/Rows steppers, live track preview, `Use min/max`, linked/unlinked Row & Column Gap, Auto Flow, Align/Justify Items, and Custom Track Templates) plus icons for Display, Direction, Align Items, and Justify Content.

### Fixed
- Top-level page widgets now span full viewport width, and interactive widget buttons include variant-specific hover colors.
- Breakpoint overrides for Desktop, Tablet, and Mobile are now independent (Tablet edits no longer cascade into Mobile).
- Inspector dropdowns (`BrxSelect`) portal to `document.body` so options always appear in front without clipping.
- Upgraded `phpmailer/phpmailer` to `^7.4` to resolve security advisories.

## [1.7.0] — 2026-12-03

### Added
- Seven lightweight page-builder widgets with full Style & Responsive (Desktop/Tablet/Mobile) controls and PHP `PuckRenderer` parity: **Hero Slider**, **Image Gallery + Carousel** (with native `<dialog>` lightbox), **Icon Boxes**, **Icon List** (with inline and collapsible `<details>` info boxes), **Testimonials** (card slider/grid with star ratings and reviewer avatar/icon), **Logo** (native `<picture>` light/dark mode and width/height controls), and **Web Share Button** (`navigator.share` with clipboard fallback).

## [1.6.2] — 2026-12-02

### Fixed
- Restoring a backup now also removes tables that were added after it was taken, so the database matches the backup again.

## [1.6.1] — 2026-12-02

### Changed
- A maintenance release with no feature changes, used to check the new update notice and buttons.

## [1.6.0] — 2026-12-02

### Changed
- The **Updates** menu shows **New** when a version is waiting; the separate **Update available** item at the bottom of the sidebar is gone.
- The Updates page is more compact, with the update buttons beside the version details.
- Clicking a release opens its notes in a side panel.

## [1.5.1] — 2026-12-02

### Fixed
- Updating no longer leaves downloaded files behind, which saves disk space on your hosting.

## [1.5.0] — 2026-12-02

### Added
- **Updates page** (System → Updates): the installed and available versions, **Update now**, and the release notes of recent versions, so you no longer need to visit GitHub.

### Changed
- **Update available** in the sidebar opens the Updates page instead of a pop-up.

## [1.4.2] — 2026-12-02

### Changed
- Test release for updating from the dashboard. Only the version number changes.

## [1.4.1] — 2026-12-02

### Changed
- **New installer**: four screens (requirements, site and database, owner account, finish) with a layout that works on phones, light and dark themes, clearer database errors, a password confirmation and a button to the dashboard.
- Visiting the root of a site that is not installed yet now opens setup.

### Fixed
- A setup token given as `?token=` now works for the whole installer, not only the first screen.

## [1.4.0] — 2026-12-02

### Added
- **Update now**: site owners can install a newer release from the update dialog. The release is checked against its signature, the database is backed up, and the site shows a maintenance page while the code is replaced. A failed update restores the previous code; the database backup is not restored automatically.
- Releases are signed, so a site only installs files published by this project.

### Upgrading
- Sites on 1.3.0 or earlier have no Update now button yet: update to 1.4.0 by hand once (see `docs/releasing.md`).
- Sites deployed by a pipeline should turn the button off with `core/config/updates.php` returning `['allow_install' => false]`.

## [1.3.0] — 2026-12-02

### Added
- **Update notice**: owners and admins see **Update available** at the bottom of the sidebar when a newer release is published, with the release notes and a download link.
- Page builder widgets render fully for visitors (Icon, Video, Nav Menu, Contact Form, Dynamic Field), with mobile stacking, better contrast and accessibility.

### Changed
- Settings → Publishing is labelled as optional static-site publishing.

### Fixed
- Content roles can use the editor; form submissions are better protected; robots.txt, HSTS and accessibility fixes from the audit.

## [1.2.2] — 2026-11-29

### Added
- **General Settings — Reading & Locale Defaults**: added `SitePreferencesController` (`GET/PUT /api/v1/settings/reading`) backed by `SettingsRepository` and a **Reading & Locale** card in `GeneralSettingsView` (`Posts Per Page`, `Date Format`, and IANA `Timezone`).
- **Global SEO & Social Settings**: added `SeoSocialSettingsView` (`/admin/settings/seo`, `GET/PUT /api/v1/settings/seo-social`) for `Title Separator`, `Default Social/OG Image`, `Google` & `Bing` site verification meta tags, `Disallow AI Training` & custom `robots.txt` disallow paths (wired to `/api/v1/crawler-policy`), and `Social Profiles`; wired `seo_social` and `reading` into `SiteDataProvider` and `PageLayout`.
- **404 Error Tracking & Redirect Toggle**:
  - Added migration `202611290015_add_redirect_enabled_and_404_logs.php` (`is_enabled` on `redirects`, plus `not_found_logs` table capped at 500 rows for shared hosting).
  - Updated `RedirectRepository`, `RedirectPresenter`, `RedirectsController`, `ApiRoutes`, and `SiteRendererController` (`GET/DELETE /api/v1/redirects/404s`) to log unmatched public 404s and respect `is_enabled`.
  - Added an inline **Enabled** switch and **404 Errors** tab with one-click **Create Redirect** in `RedirectsView`.
- **Editor Ergonomics**: added live word count, character count, and estimated reading time footer in `TiptapArticleEditor`, plus a collapsible `OutlinePanel` in `EntryEditorRoute`.

## [1.2.1] — 2026-11-29

### Added
- **Bricks-style Page Builder Widgets** (`@bs/page-builder` + `PuckRenderer.php` + `embed.js`): added `Button`, `Video` (YouTube, Vimeo, self-hosted MP4/WebM), `Divider`, `Spacer`, `Accordion` (native `<details>`/`<summary>`), `Tabs` (ARIA tablist/tabpanel + `initTabs`), and `NavMenu` (`main`/`footer` menus with live preview in Puck).
- **Customizable Global Header & Footer Templates**: `SiteDataProvider`, `PageLayout`, and Astro `BaseLayout` now render active published `header` and `footer` Puck templates from `c_templates`, falling back cleanly to the default header/footer when none are published.

### Changed
- **Admin Loading States**: removed all skeleton loaders across `@bs/ui` (`DataTable`, `MetricCard`, `PageLoadingSkeleton`) and `admin` views/components, replacing them with the shared accessible `<Spinner />` state.

### Fixed
- **Site Layout, Header/Footer Alignment & Static Assets**:
  - Added `/site-assets/` rewrite rule to `.htaccess-mode-b` so `tokens.css`, `page-builder.css`, and `embed.js` serve directly in Mode B deployments.
  - Added `filemtime` cache-busting query strings to `site-assets` links in `PageLayout.php`.
  - Unified site container width to `1280px` (`--site-width`), made `main` full-width for full-bleed `Section` backgrounds, prevented header `NavMenu`/heading wrapping, prevented nested `<header>`/`<footer>` landmarks, and ensured `.bs-heading a` inherits heading color in dark footers.
- **CI & Accessibility**: resolved pre-existing ESLint/TypeScript (`PuckModernSelectField`), PHPStan, OpenAPI/client sync, and WCAG AA contrast token issues.

## [1.2.0] — 2026-11-28

### Added
- **Bricks-style composable Page Builder** (`@bs/page-builder` + `PuckRenderer.php`): replaced the legacy 9-block set with composable Layout (`Section`, `Container`, `Block`), Basic (`Text`, `Icon`, `ImageBlock`), and Interactive (`ContactForm`, `CollectionLoop`) primitives with responsive inspector controls, dynamic collection query loops, and faceted client-side filtering in `embed.js`.
- **Dynamic custom collections & `FULLTEXT` listing search**:
  - `PublicEntriesController::site()` exposes public custom collections; `SiteRendererController::sitemapXml()` includes custom collection routes; Astro starter dynamically generates `[collection]/index.astro` and `[collection]/[slug].astro` routes.
  - `SchemaPlanner` emits null-safe typed virtual generated columns (`DECIMAL`, `SIGNED`, `DATE`, `DATETIME(3)`, `TINYINT(1)`) using portable `JSON_TYPE(...) = 'NULL'` across MySQL and MariaDB, plus composite `FULLTEXT (title, search_text)` indexes (migration `202611280014_expand_fulltext_search_indexes`).
  - `EntryRepository` uses driver-aware `MATCH(...) AGAINST (? IN BOOLEAN MODE)` on MySQL/MariaDB with safe `LIKE` fallback for SQLite, short tokens (< 3 chars), and legacy indexes.
- **Admin Custom Fields & Schema Builder controls**: dedicated schema-driven editors for `enum`, `multi_enum`, `media`, `relation`, `color`, `date`, `datetime`, `time`, `boolean`, `number`, and `repeater` fields.
- **Zero-PHP static HTML cache & cron-optional scheduler**: `RenderedPageCache` writes raw HTML snapshots under `public/cache-html/` served directly by `.htaccess` / `.htaccess-mode-b` (and `index.php` fast path) without PHP bootstrap; `PublicResponseCache` uses `filemtime` expiry eviction; `Scheduler::runOpportunistic()` provides a non-blocking `flock`-guarded fallback when system cron is unavailable.
- **Scoped `PluginContext` lifecycle**: `PluginInterface::boot(PluginContext $context)`, `PluginManager`, `ContactFormPlugin`, and `CoreServiceProvider` wire priority hooks, capability declarations, and `EventBus` listeners with clean teardown on disable/uninstall; catalog stubs (`seo-pro`, `web-analytics`) surface `is_implemented: false` (`Coming Soon` in `/admin/marketplace` and HTTP `422` install guard).

### Security
- Remediated 25 audit findings (documented in `docs/security-audit-remediation.md`): tightened installer lock/token gating, SSRF/URL validation, SQL identifier and branding CSS sanitization, `core/config/.htaccess` and `core/storage/.htaccess` fail-closed access rules, `requireStepUp()` enforcement on destructive collection/schema endpoints, MCP token verification, and `symfony/filesystem` (`7.4.25` for `CVE-2026-135803`).

### Fixed
- Rebalanced `admin/vite.config.ts` chunk splitting to keep initial admin shell JS under budget (`191.7 KB` gzip).
- Fixed dark-mode contrast tokens (`--primary`, `--muted-foreground`, `--foreground-muted`), `DatePicker`/`DateTimePicker` WCAG 2.5.3 `label-content-name-mismatch`, and `PublishingSettingsView` deploy-now form overwrite race.
- Updated CI release smoke script (`tools/test-release-http.php`), integration suites (`MigratorRollbackTest`, `ContentRestApiIntegrationTest`, `McpHttpIntegrationTest`, `PublishingPipelineIntegrationTest`), and Playwright designer spec (`page-designer.spec.ts`) so all CI jobs pass.

## [1.1.0] — 2026-11-02

### Added
- **Puck visual page builder** replaces the block system end-to-end: full-screen designer at `/design/pages/{id}` (drag/drop/nest, per-page draft preview, Save Draft/Publish toolbar), shared `@bs/page-builder` component package (Hero, RichText, Callout, FAQ, CTA banner, Features grid, Image, Spacer, Contact form embed), side drawer for issue/details review patterns, and the pages `content` field (`puck` type, migration 0012 converts legacy blocks).
- **Plugin marketplace + contact form plugin**: install/enable/uninstall from `/admin/marketplace`; form builder, public form embed (`data-bs-form` hydrated by embed.js), inquiry inbox with read/unread; endpoints gated on plugin installation.
- **Site Health triage**: issues render as a compact DataTable with severity tabs and a detail drawer (rule, entity, recommended fix, Edit entry); findings can be dismissed/restored individually or in bulk (persisted server-side).
- **Audit log bulk delete**: checkbox selection with type-to-confirm, owner-gated `POST /audit/delete`.
- **Drag-to-reorder** across the admin: navigation menus (nested tree — drag to reorder and nest children) and schema-builder fields, via dnd-kit grips with keyboard support; arrow-button reordering removed.
- **Admin design pass**: Geist typeface (self-hosted), documented type hierarchy, data-table header/body alignment fix + row affordances, spinner-only loading states, dark-mode pre-paint background (no white flash), persistent admin shell (sidebar/topbar no longer remount per section).
- **Entry editor (pages)**: compact columns — Title, editable Page URL, Customize hand-off to the builder, SEO card (meta title/description, SERP preview); the entry form never writes page content, preventing designer clobbering.
- **Starter**: Astro upgraded 5.18 → 7.4.4 with `@astrojs/react` islands support; Puck content renders server-side (zero client JS on content pages); draft preview page as a client island; per-page hashed CSP; node 24 in CI/deploy.

### Changed
- Navigation singleton storage flattened to schema-valid repeater rows (`menu`/`parent_id`/`position`); public site nav composes children from `parent_id`.
- Admin bundles Geist + builds under Vite 8; size budget rebalanced to the new shell.

### Fixed
- Menu editor saves actually persist now (previous `menus` payload was schema-invalid — every save 422'd).
- DataTable header/body column alignment drift (actions column width), padding mismatch, pointer cursor on clickable rows, tooltips on truncated cells.
- Dark mode no longer flashes white before first paint; DataTable `onStateChange` now merges patches (tab/filter state no longer wiped by the search debounce).
- Menus page editor drag state persists to Save; date-picker tests no longer break at month rollover.

## [Unreleased]

### Added
- **Branding** (`/admin/branding`): logo/favicon (media library), light + dark color palettes, button/card/image border & radius groups, font pairing and responsive H1–H6 scale, site width (px/%). Tokens are exposed via `GET /api/v1/public/site` and applied on the static site as CSS variables (WCAG auto-contrast, dark mode via `prefers-color-scheme`).
- **Collection builder**: Schema Builder now creates/edits collections, typed fields, and taxonomy attachments against the live API with a reviewed plan/apply flow.
- **Entry editor**: schema-driven custom-field panel and per-taxonomy term pickers for any collection.
- **Collections sidebar accordion + Collections index page**; singletons deep-link to their dedicated screens.
- **AI Studio** pending-changes review screen (`/admin/ai`, read-only).
- **Developer hub** page linking Schema Builder, Background Jobs and API Explorer.
- **Installer redesign**: themed step-by-step wizard (requirements → database → owner → finish) with verification panels, back navigation, themed error/retry pages and copy-cron; MySQL 8.4 verified end-to-end.
- **Sitemap upgrades**: per-URL lastmod, image extensions, noindex/utility exclusions, chunked index over 10k URLs, XML escaping; canonical base URL resolves from CMS settings.
- **Public site theme**: light botanical palette with dark-green brand accents, redesigned header/footer, 1380px site width, dark-mode palette support.

### Fixed
- Media security scanner no longer false-positives on GD-re-encoded raster images (WebP/JPEG binary bytes).
- Singleton saves no longer fail with "Entry not found" after a soft-delete (auto-restore in `SingletonsController`).
- Entry editor: saved slugs are no longer clobbered by auto-derive; editor no longer opens flagged as unsaved.
- Navigation menus screen saves the payload shape consumed by the public site API.
- Media library alt text no longer renders the literal string "null".
- Route loading and dashboard widgets show themed skeleton loaders (contained width) instead of a round spinner or flashed empty states.


### Added
- Monorepo skeleton (`core`, `admin`, `packages/ui`, `packages/client`, `packages/renderer`, `starter`, `tools`, `spikes`).
- Core PHP test and analysis suite: PHPUnit 11, PHPStan level 8, PHP-CS-Fixer (PSR-12 strict).
- Multi-version CI workflow in `.github/workflows/ci.yml` (PHP 8.2/8.3/8.4 x MySQL 8.0/8.4 x MariaDB 10.6/10.11/11.4).
- Allow-listed dependency pins in `DEPENDENCIES.md`.
- Architectural decisions and primary source verification log in `NOTES.md`.
