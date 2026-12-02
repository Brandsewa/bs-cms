# Page Builder review: 1 Dec 2026

**What was tested:** I built a home page on the live site (bskickstarter.com) that uses **all 19 page-builder widgets**. I then reviewed it in three places:
- the editor canvas (`/admin/design/pages/…`);
- the server-rendered **Preview**, which is what visitors get;
- that same preview at **phone width** (375 px).

**The test page:** "Home - Page Builder Showcase (Draft)", at `/home-page-builder-showcase-draft`.
- It is still a **draft**. The real home page (`/home`) was not touched.
- Its builder data is in [`showcase-home.puck.json`](showcase-home.puck.json), produced by [`showcase-home.mjs`](showcase-home.mjs).

**How it was built:** my browser automation can't perform the drag into the editor's canvas iframe (see P1-1). So I wrote the page data with the same structure the editor saves and saved it through the editor's own API call (`PATCH` with `If-Match`). Then I reopened it in the editor and changed settings through the panels; for example, I set the hero heading's colour, saved it, and checked it reached visitors.

---

## Summary

| Area | Verdict |
|---|---|
| Widgets that render correctly for visitors | 14 of 19 |
| Widgets broken or misleading for visitors | **Icon, Video, Nav Menu, Contact Form, Dynamic Field** |
| Editor canvas versus what visitors see | **Not reliable**: row layouts, typography and icons all differ |
| Mobile | **Not responsive**: column widths never stack and there are no per-device settings |
| Accessibility of the output | Good: Tabs use ARIA tabs, Accordion uses `<details>`, icons are hidden from screen readers, there is one H1 and images have alt text |
| Accessibility of the editor | **Poor**: adding a block is drag-only, and announcements expose internal IDs |

The biggest problems:
1. The editor and the live page disagree, so authors can't trust what they see.
2. Several widgets fail silently for visitors.
3. Layouts don't adapt to phones.

---

## P1: broken or misleading for visitors (✅ all five fixed in `fix/page-builder-visitor-widgets`)

**Fixed:**
- **Icon:** the PHP icon table is now generated from `lucide-react` (`tools/generate-lucide-icons.mjs` → `core/resources/icons/lucide.php`, 1,891 icons). A parity test fails if the picker and the table drift apart. The Button widget's icon is now rendered too, and icon names are sanitised before they go into the `class` attribute.
- **Video:** one shared page CSP (`SiteRendererController::pageCsp()`) adds `media-src 'self' https:` and `frame-src` for the YouTube no-cookie and Vimeo player hosts. It is used for live pages and previews, and also by the `.htaccess` variants and the admin middleware. The Rickroll default is gone, and a Video with no usable source renders nothing for visitors.
- **Nav Menu:** page content is now rendered with the site's real menus (`main`/`header`/`footer`), and an empty menu renders nothing instead of made-up "Home · Blog" links.
- **Contact Form:** if the form can't load, `embed.js` hides the whole section and logs a console warning for admins. The server markup no longer contains authoring text.
- **Dynamic Field:** pages now pass the current entry to the renderer, so `entry.*` sources resolve.

**Also fixed:** Button and Video read setting keys that might be missing (`style`, `size`, `align`, `sourceType`, `aspectRatio`), producing PHP warnings and an empty `bs-button--` class. All six occurrences are fixed.

**Verified:** on a fresh MySQL 8.4 sim install with this showcase page, all 9 visitor-side checks pass, and the full sim HTTP/security suite passes.

### P1-1. The Icon widget offers about 1,600 icons, but visitors can only see 12
- **Editor:** the icon picker lists the whole Lucide set (`getAllIconNames()`).
- **Live page:** `core/src/Site/PuckRenderer.php` (around lines 870–885) has drawings for only `star, heart, check, arrow-right, arrow-left, user, settings, search, phone, mail, bell, shopping-cart`. Any other icon is drawn as a generic ⊕, even though the right class name (`lucide-leaf`) is still added.
- **Seen:** `leaf`, `mountain`, `calendar` and `award` look correct in the editor and all appear as ⊕ to visitors.
- **Fix:** generate the PHP icon table from the same `lucide` package at build time (for example, a script that writes `resources/icons/lucide.php`). Or render icons as inline SVG strings saved in the page data at edit time. Either way, add a test that every icon the picker offers has a server-side drawing.

### P1-2. Video: external sources are blocked by the site's Content Security Policy
- Both the public pages and the editor send `Content-Security-Policy: default-src 'self'` with no `media-src` or `frame-src`.
- **Seen:** a self-hosted MP4 on another domain shows its poster image but can't play: "Loading media … violates … default-src 'self'".
- YouTube and Vimeo embeds are iframes, and with no `frame-src` they will be blocked the same way.
- **Fix:** add `media-src 'self' https:` and `frame-src https://www.youtube-nocookie.com https://player.vimeo.com` to the page CSP in `SiteRendererController::respond()` and the `.htaccess` static CSP. Better still, build the CSP from the media sources the page actually uses.
- **Also:** the Video widget's **default URL is a Rickroll** (`youtube.com/watch?v=dQw4w9WgXcQ`, in `video.tsx` defaultProps). Use an empty value with a "Paste a YouTube, Vimeo or MP4 link" placeholder.

### P1-3. Nav Menu: the default menu (`main`) doesn't match the site's menus
- The widget offers `main` and `footer`, but the site's navigation items are tagged `header` and `footer`.
- **Seen:** with `main` selected, visitors get a hard-coded "Home · Blog" fallback instead of the real header menu (Home, About Tea, Tea Estates, Brewing Guide, Journal, Contact).
- **Fix:** offer the menus that actually exist in the navigation settings (header, footer, any custom ones), and treat `main` as `header` for existing pages.

### P1-4. Contact Form: shows a red error box to visitors when the form doesn't exist
- The Contact Form plugin isn't installed on live, so `/api/v1/public/forms/contact-us` returns 404.
- **Seen:** visitors see "Unable to load form (Form not found or unpublished)" in a red box.
- **Fix:**
  - On the public page, render nothing (or an email link) when the form can't load.
  - In the editor, show a warning on the block and let authors pick from existing forms instead of typing a handle.
  - Hide the widget from the palette while the plugin isn't installed.

### P1-5. Dynamic Field: "Entry Title" doesn't show the page's title
- **Seen:** with source `entry.title`, the page rendered the fallback ("Darjeeling Tea Knowledge Hub") instead of its own title ("Home - Page Builder Showcase (Draft)").
- **Fix:** when rendering a page, pass the current entry into the renderer so `entry.*` sources resolve. Add a test for `entry.title` on a page.

---

## Status of the P2 and P3 items (✅ fixed in `fix/page-builder-remaining`)

- **P2-1** layout blocks render inline, so columns match the live page. **P2-2** the canvas uses the site's stylesheet, scoped to the canvas. **P2-4** headings no longer show text-only options.
- **P2-3** a layout text colour reaches headings and outline buttons; the inspector warns about low contrast with a one-click fix.
- **P2-5** "Stack on mobile" (on by default for rows). Full per-device settings are **not** built. **P2-6** collapsible header menu on phones.
- **P3-1** "Add a block" control above the palette. **P3-2** readable announcements. **P3-3** video title and captions. **P3-4** loop indent. **P3-5** "Copy preview link" when pop-ups are blocked. **P3-6** correct page URL prefix and a slug-lock hint. **P3-7** labelled tree toggles; the label test covers `<button>`. (The featured-image control already had a text label.) **P3-8** consistent names.
- Also: the site's `page-builder.css` had drifted from the editor's by ~225 lines; it is now generated from one source (`tools/sync-site-css.mjs`).
- **Deploy note:** `core/public/site-assets/` (`embed.js`, `tokens.css`, `page-builder.css`) must be deployed too; the earlier manual deploys excluded that folder.

## P2: the editor doesn't match the live page (WYSIWYG gaps)

### P2-1. Row layouts collapse in the editor canvas
- A Block set to `flex-direction: row` containing three 30%-wide Blocks renders correctly for visitors, but in the editor the columns shrink to roughly 40 px strips with overlapping icons and text.
- **Cause:** the editor wraps each dropped child in its own element, which becomes the flex item, so the child's `width`/`flex-basis` doesn't apply.
- **Fix:** have the inner element fill its wrapper (`display: contents` on the wrapper), or move the child's sizing onto the wrapper. The Puck docs describe this for nested flex/grid layouts.

### P2-2. The editor canvas doesn't use the site's typography or branding
- An H1 shows as small bold system text in the editor but as a 36 px serif headline on the site.
- The Typography panel shows **16 px** as the font size for an H1, and **#1e293b** as the default text colour instead of the brand's heading colour.
- **Fix:** load `site-assets/tokens.css` and `page-builder.css` into the canvas iframe, and show the inherited value as a placeholder rather than a fake value.

### P2-3. Section background colour doesn't set a contrasting text colour
- A dark Section background leaves headings, text and outline buttons dark, so they're unreadable (`rgb(32,48,31)` on `#1e3d2b`). Each child has to be recoloured one by one.
- **Fix:**
  - Add a "Text colour" (or "Dark/Light content") option on Section, Container and Block that its contents inherit.
  - Show a contrast warning in the Style panel when text fails WCAG AA against the nearest background.
  - Give the outline button a light variant.

### P2-4. Settings that don't belong to the widget
- The Heading's Content tab shows "Words limit" and "Read more suffix", which are inherited from Text and make no sense for a heading. Only show them where they apply.

---

## P2: mobile and responsiveness

### P2-5. Widths and directions don't change for phones
- **Seen at 375 px:**
  - The three 30% feature columns are **74 px wide each**, with one word per line.
  - The 48% image and video columns are 119 px wide.
  - Nothing stacks. There's no horizontal scrolling, but the text is unreadable.
- **The builder has device buttons, but settings aren't stored per device.** The editor shows desktop, tablet and mobile toggles in the top bar, but layout settings (`width`, `flexDirection`, `gap`, padding) are stored once for all screen sizes.
- **Fix, in order of effort:**
  1. A per-Block "Stack on mobile" switch: below 768 px, wrap the row and make children 100% wide. Make it on by default for row layouts.
  2. Per-device overrides for the layout fields, emitted as CSS media queries. The renderer already does this for branding heading sizes.

### P2-6. Theme: the site header has no mobile menu
- At 375 px the six header links wrap onto two lines under the logo. This isn't a page-builder issue, but it affects every page built with it.

---

## P3: editor experience and accessibility

| # | Issue | Suggested fix |
|---|---|---|
| P3-1 | **Adding a block is drag-only.** Clicking a widget or pressing Enter in the palette does nothing, so keyboard and screen-reader users can't build pages. | Add "click to insert after the selected block", an "Add block" (+) button between blocks, and keyboard insertion. |
| P3-2 | **Screen-reader announcements expose internal IDs**: "Draggable item Section-09bb0c5e-… was dropped over droppable target \_r\_2j\_". | Give Puck's drag announcements readable text ("Section moved into Hero section"). |
| P3-3 | **Video has no accessible name and no captions option.** | Add "Title" (for `aria-label`/`title`) and "Captions (.vtt)" fields, and output a `<track>`. |
| P3-4 | **Collection Loop heading sits about 11 px further in** than surrounding content. | Use the same horizontal padding as other blocks. |
| P3-5 | **The Preview button opens a new tab**, which popup blockers may block after the token request. | Already handled by opening `about:blank` synchronously; also add a "Copy preview link" fallback. |
| P3-6 | **Entry form, page URL:** the slug field is locked (padlock) while it auto-derives, and typing into it fails silently. Its `/pages/` prefix is also wrong: pages live at the site root. | Unlock when the user types (or show a "click the lock to edit" hint), and show the real URL prefix. |
| P3-7 | **Entry form:** the button next to "Featured Image" has no accessible name. | Add an `aria-label`. The source test added in #50 only covers `<Button>`; extend it to plain `<button>`s. |
| P3-8 | The palette calls it **"Custom Element"** while the code and docs call it Custom HTML; **"Basic Text"** versus Text. | Use one name in the palette, the outline and the docs. |

---

## What works well
- **Layout model:** Section → Container → Block nesting renders clean, semantic HTML on the live page (`<section>`, ID-anchored blocks, sensible max-width containers).
- **Tabs:** proper `role=tablist/tab/tabpanel` with `aria-selected` and `aria-controls`.
- **Accordion:** native `<details>`/`<summary>`, with "first open" honoured.
- **Image:** alt text, caption, aspect ratio, cover fit, rounded corners and lazy loading all render correctly.
- **Rich Text:** links, lists and bold text render and are sanitised.
- **Collection Loop:** shows the latest 3 posts in 3 columns, newest first.
- **Custom HTML:** HTML and scoped CSS render, and scripts aren't executed on output.
- **Styling:** a colour change made in the editor's Style panel reaches visitors. Draft saving and `If-Match` version checks work.
- **Heading structure:** one H1 per page and a logical H2/H3 hierarchy.

## Suggested order of work
1. **P1-1 icons, P1-2 CSP for video, P1-5 Dynamic Field.** These are small, contained fixes with big visible impact.
2. **P1-3 Nav Menu and P1-4 Contact Form.** Stop showing placeholders and errors to visitors.
3. **P2-5 "Stack on mobile"**, then **P2-3 inherited text colour with a contrast warning**.
4. **P2-1 and P2-2: make the editor match the live page.**
5. **P3-1: keyboard and click insertion**, plus the other editor accessibility items.

Each fix should come with a test that renders the widget through **both** the React editor component and `PuckRenderer.php` and compares the key output (icon drawing, URLs, text). Most P1/P2 bugs here come from the two renderers drifting apart.

---

## Related findings outside the page builder (from the same session)
- **The static Astro deploy is obsolete and writes to the wrong folder.**
  - The `HOSTINGER_DEPLOY_PATH` secret points to `domains/bskickstarter.com/core/public/spike-c`, not the live `public_html`.
  - The live site is fully PHP-rendered: the Astro files in `public_html` (`_astro/`, `pagefind/`, `llms.txt`, the root `index.html`) are never served and return 404.
  - 23 of those unreachable files are still world-writable. Either delete them and retire `deploy.yml`, or point the secret at the right place if the static site is still wanted.
