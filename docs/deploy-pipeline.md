# Deploy pipeline

```
local (dev/sim) -> branch -> pull request -> CI -> merge to main -> "Deploy CMS" workflow -> live
```

The workflow is `.github/workflows/deploy-core.yml`; the server-side logic is
`scripts/deploy/remote-deploy.sh`. This deploys the CMS itself. The admin's Settings → Publishing
panel is separate and optional: it only asks an external static site to rebuild.

## One-time setup

1. **Repository variables** (Settings → Secrets and variables → Actions → Variables):
   - `PRODUCTION_PATH`: folder that contains `core/`, relative to the SSH user's home.
   - `SITE_URL`: e.g. `https://example.com` (no trailing slash).
2. **Secrets** (repository secrets): `HOSTINGER_SSH_HOST`, `HOSTINGER_SSH_PORT`,
   `HOSTINGER_SSH_USER`, `HOSTINGER_SSH_PRIVATE_KEY`, `HOSTINGER_SSH_KNOWN_HOSTS`.
3. Recommended: protect `main` (require a pull request and passing checks), and add required
   reviewers to the `production` environment if your GitHub plan supports it.

## Deploying

Actions → **Deploy CMS (production)** → Run workflow, on `main`.

1. Run with `mode: dry-run` first and read the log.
2. Run again with `mode: deploy`. The first ever deploy also needs `adopt_current`.

From a terminal: `gh workflow run deploy-core.yml -f mode=dry-run`

## What a deploy does

1. Refuses unless CI succeeded for the commit.
2. **Stops if files on the server differ from what the last deploy left** (hand edits, uploads).
   Bring that work into git first, or use `adopt_current` to overwrite it (it is in the backup).
3. Stops if a schema change would hide fields, drop indexes, or is of an unknown kind.
4. Backs up the database and code to `~/bs-deploy/backups` (ten of each are kept).
5. Replaces code. Never touches `core/config`, `core/storage`, `core/public/media`, or (unless
   `sync_theme`) `core/public/site-assets/tokens.css`.
6. Runs migrations and `schema:seed`, clears caches.
7. Checks `/health`, `/`, `/admin/login` (200) and an API route (401). **On failure it restores
   the previous code automatically.** The database is not restored automatically.
8. Records the live commit in `~/bs-deploy/current-release`.

## Rolling back

Code: revert the change on `main` and deploy again. Database (only if a migration caused the
problem): `php core/bin/bs backup:restore --file=~/bs-deploy/backups/db-<time>.sql`.

## Limits

- The theme file is preserved by default, so theme changes in the repository do **not** reach
  the site unless you deploy with `sync_theme`.
- Health checks cover availability, not appearance.
- Test the script after editing it: `bash scripts/deploy/test-remote-deploy.sh` (Linux; CI runs it).

## Rehearsing on the simulator

`scripts/deploy/rehearse-in-sim.sh` runs the deploy script against the local simulator; the
steps to prepare it are in the script's header. Run it after changing `remote-deploy.sh`, and
before the first production deploy.
