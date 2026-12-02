# Releasing

Installed sites compare their own version (`Application::VERSION`) with the latest GitHub release
and show owners and admins an **Update available** item in the sidebar. They check at most every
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

For now this is manual: back up, then upload the release over the install, keeping `core/config`,
`core/storage`, `core/public/media` and the site's theme, and run `php core/bin/bs migrate`.
Updating from inside the dashboard is not built yet.

To stop a site checking, add `core/config/updates.php` returning `['enabled' => false]`.
