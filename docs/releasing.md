# Releasing

Installed sites compare their own version (`Application::VERSION`) with the latest GitHub release
and show owners and admins a **New** badge on the **Updates** menu item. They check at most every
six hours, and only send the request for the latest release with a generic user agent.

## Signing key (one-time)

The repository owner runs this once, then commits `core/resources/release-key.pub`:

```
php tools/setup-signing-key.php
```

It stores the private key directly in the Actions secret `RELEASE_SIGNING_KEY`; it is never shown or
saved locally, so it cannot be recovered, only replaced. Anyone who can change workflows on `main`
can use that secret, so protect `main`.

## Publish a release

1. In a pull request, raise `Application::VERSION` in `core/src/Kernel/Application.php`
   (`x.y.z`) and add a `## [x.y.z]` section to `CHANGELOG.md`. That section becomes the release
   notes users read.
2. Merge, and wait for CI on `main`.
3. Actions → **Publish release** → Run workflow, on `main`.

Publishing is what notifies sites, so nothing is released automatically.

## Updating a site

Owners see **Update now** on the **Updates** page (System menu), which also lists the notes of recent releases (signed releases only). It verifies the release,
refuses data-losing schema changes, backs up the database, replaces the code under maintenance mode
and upgrades the database. A failure restores the previous code; the database backup is in
`core/storage/backups` and is not restored automatically. To restore it, run
`php core/bin/bs backup:restore --file=<backup>` on the server. This also removes tables with the
site's prefix that are not in the backup.

Do not use it on a site deployed by the GitHub pipeline (the next deploy would report server edits).
Turn it off there with `core/config/updates.php` returning `['allow_install' => false]`.

By hand: back up, upload the release over the install keeping `core/config`, `core/storage`,
`core/public/media` and the site's theme, then run `php core/bin/bs migrate` and `schema:seed`.

To stop a site checking, add `core/config/updates.php` returning `['enabled' => false]`.
