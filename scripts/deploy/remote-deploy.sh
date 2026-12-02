#!/usr/bin/env bash
# Deploys an extracted BS CMS release over a live install. Runs ON THE SERVER.
# Used by .github/workflows/deploy-core.yml; see docs/deploy-pipeline.md.
#
# Required env: STAGE (extracted release, contains core/), LIVE (install dir, contains core/),
#               SHA (commit being deployed), HEALTH_BASE (e.g. https://example.com)
# Optional env: MODE=deploy|dry-run (default dry-run), ADOPT=1 (accept the current live files as the
#               baseline), SYNC_THEME=1 (also overwrite site-assets/tokens.css), STATE, LOCK_DIR,
#               PHP_BIN, CURL_OPTS
set -Eeuo pipefail

: "${STAGE:?}" "${LIVE:?}" "${SHA:?}" "${HEALTH_BASE:?}"
MODE="${MODE:-dry-run}"
ADOPT="${ADOPT:-0}"
SYNC_THEME="${SYNC_THEME:-0}"
STATE="${STATE:-$HOME/bs-deploy}"
LOCK_DIR="${LOCK_DIR:-$HOME/deploy.lock}"
PHP_BIN="${PHP_BIN:-php}"
CURL_OPTS="${CURL_OPTS:-}"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
MANIFEST="$STATE/manifest.sha256"
LOCKED=0
APPLYING=0

say() { printf '%s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

[ -d "$STAGE/core" ] || die "STAGE has no core/ directory"
[ -f "$LIVE/core/bin/bs" ] || die "LIVE is not a BS CMS install (core/bin/bs missing)"
case "$MODE" in deploy | dry-run) ;; *) die "MODE must be deploy or dry-run" ;; esac
mkdir -p "$STATE/backups"
chmod 700 "$STATE" "$STATE/backups"

# Paths (relative to core/) that belong to the site, never to a release.
EXCLUDES=(--exclude=/config/ --exclude=/storage/ --exclude=/public/media/ --exclude=/public/cache-html/ '--exclude=/public/admin_backup_*/')
# The live theme is site-specific unless the operator asks to replace it.
if [ "$SYNC_THEME" != 1 ] && [ -f "$LIVE/core/public/site-assets/tokens.css" ]; then
  EXCLUDES+=(--exclude=/public/site-assets/tokens.css)
fi

# Every file a deploy manages, with its checksum. Used to detect hand edits on the server.
snapshot() {
  (
    cd "$LIVE"
    {
      find core \( -path core/config -o -path core/storage -o -path core/public/media \
        -o -path core/public/cache-html -o -path 'core/public/admin_backup_*' \) -prune -o -type f -print
      # `if`, not `&&`: a missing root file must not make the pipeline fail (pipefail).
      for f in index.php .htaccess; do if [ -f "$f" ]; then printf '%s\n' "$f"; fi; done
    } | LC_ALL=C sort | while IFS= read -r f; do sha256sum "$f"; done
  )
}

bs() { (cd "$LIVE" && "$PHP_BIN" core/bin/bs "$@"); }

clear_caches() {
  bs cache:clear >/dev/null
  if [ -d "$LIVE/core/public/cache-html" ]; then find "$LIVE/core/public/cache-html" -mindepth 1 -delete; fi
}

# Copy a release (or a backup) over LIVE. $1 = source dir containing core/.
sync_code() {
  rsync -rlcp --chmod=D755,F644 --delete "${EXCLUDES[@]}" "$1/core/" "$LIVE/core/"
  for f in index.php .htaccess; do
    if [ -f "$LIVE/$f" ] && [ -f "$1/$f" ]; then
      cp "$1/$f" "$LIVE/$f.new" && chmod 644 "$LIVE/$f.new" && mv "$LIVE/$f.new" "$LIVE/$f"
    fi
  done
}

HEALTH_PATHS=(/health / /admin/login /api/v1/collections)
HEALTH_WANT=()

status_of() { # path, phase
  # shellcheck disable=SC2086
  curl -s -o /dev/null -m 30 -w '%{http_code}' $CURL_OPTS "$HEALTH_BASE$1?deploy=$SHA-$TS-$2" || true
}

# Each address must answer after the deploy as it did before it (a site may legitimately have no
# homepage). /health must always be 200, and a broken "before" never becomes the expectation.
record_baseline() {
  local i got standard
  for i in "${!HEALTH_PATHS[@]}"; do
    standard=200
    if [ "${HEALTH_PATHS[$i]}" = /api/v1/collections ]; then standard=401; fi
    got="$(status_of "${HEALTH_PATHS[$i]}" before)"
    case "$got" in 000* | 5* | '') got=$standard ;; esac
    if [ "${HEALTH_PATHS[$i]}" = /health ]; then got=200; fi
    HEALTH_WANT[i]=$got
  done
}

health() {
  local i got ok=0
  for i in "${!HEALTH_PATHS[@]}"; do
    got="$(status_of "${HEALTH_PATHS[$i]}" after)"
    say "  health ${HEALTH_PATHS[$i]} -> $got (want ${HEALTH_WANT[$i]})"
    [ "$got" = "${HEALTH_WANT[$i]}" ] || ok=1
  done
  return $ok
}

rollback() {
  say "ROLLING BACK code from $STATE/backups/code-$TS.tgz"
  local tmp="$STATE/rollback-$TS"
  mkdir -p "$tmp"
  tar xzf "$STATE/backups/code-$TS.tgz" -C "$tmp"
  sync_code "$tmp"
  clear_caches || true
  rm -rf "$tmp"
  say "Code restored. The database was NOT rolled back; if a migration ran, restore it with:"
  say "  php core/bin/bs backup:restore --file=$STATE/backups/db-$TS.sql"
}

finish() {
  local status=$?
  trap - EXIT
  if [ "$status" != 0 ] && [ "$APPLYING" = 1 ]; then rollback || say "ROLLBACK FAILED - restore manually"; fi
  if [ "$LOCKED" = 1 ]; then rm -rf "$LOCK_DIR"; fi
  exit "$status"
}
trap finish EXIT

mkdir "$LOCK_DIR" 2>/dev/null || die "another deploy holds $LOCK_DIR ($(cat "$LOCK_DIR/owner" 2>/dev/null || echo unknown))"
LOCKED=1
printf 'remote-deploy %s %s\n' "$SHA" "$TS" >"$LOCK_DIR/owner"

say "== 1. Check for changes made directly on the server"
snapshot >"$STATE/live-now.sha256"
if [ -f "$MANIFEST" ]; then
  # Plain files only: shared hosts may have no /dev/fd, so no process substitution here.
  differs=0
  diff "$MANIFEST" "$STATE/live-now.sha256" >"$STATE/drift.diff" || differs=$?
  [ "$differs" -le 1 ] || die "could not compare the live files with the last deploy"
  if [ "$differs" = 1 ]; then
    say "Files differ from what the last deploy left:"
    awk '/^[<>]/ {print $3}' "$STATE/drift.diff" | LC_ALL=C sort -u | head -40 | sed 's/^/  /'
    [ "$ADOPT" = 1 ] || die "live files were changed outside the pipeline. Save that work in git first, or re-run with adopt_current."
    say "adopt_current set: these changes will be overwritten (they are in the backup)."
  else
    say "  live files match the last deploy"
  fi
else
  say "  no record of a previous pipeline deploy"
  [ "$ADOPT" = 1 ] || [ "$MODE" = dry-run ] || die "first run: re-run with adopt_current after checking the dry run"
fi

say "== 2. What would change"
rsync -rlcn --delete --itemize-changes "${EXCLUDES[@]}" "$STAGE/core/" "$LIVE/core/" >"$STATE/dry-run.txt"
say "  update/add: $(grep -c '^[<>]f' "$STATE/dry-run.txt" || true)  delete: $(grep -c '^\*deleting' "$STATE/dry-run.txt" || true)"
grep -E '^[<>]f|^\*deleting' "$STATE/dry-run.txt" | grep -v 'public/admin/assets/' | head -60 | sed 's/^/  /' || true

say "== 3. Database schema safety"
schema="$(bs schema:diff --dir="$(cd "$STAGE/core/resources/schema" && pwd)")" || die "schema:diff failed"
planned="$(printf '%s\n' "$schema" | grep -o '"type":"[a-z_]*"' | cut -d'"' -f4 || true)"
unsafe="$(printf '%s\n' "$planned" | grep -vE '^(create_collection|add_field|add_index)?$' | LC_ALL=C sort -u | tr '\n' ' ' || true)"
printf '%s\n' "$schema" | grep -E '^\[Collection|Change:' | head -30 | sed 's/^/  /' || true
[ -z "$(printf '%s' "$unsafe" | tr -d ' ')" ] || die "schema changes that could lose data: $unsafe. Apply them by hand."

if [ "$MODE" = dry-run ]; then
  say "== Dry run complete. Nothing was changed."
  exit 0
fi

say "== 4. Back up"
bs backup:create >/dev/null
dump="$(ls -t "$LIVE"/core/storage/backups/*.sql | head -1)"
cp "$dump" "$STATE/backups/db-$TS.sql"
root_files=()
for f in index.php .htaccess; do if [ -f "$LIVE/$f" ]; then root_files+=("$f"); fi; done
tar czf "$STATE/backups/code-$TS.tgz" -C "$LIVE" --exclude=core/storage --exclude=core/public/media --exclude=core/public/cache-html ${root_files[@]+"${root_files[@]}"} core
chmod 600 "$STATE/backups/db-$TS.sql" "$STATE/backups/code-$TS.tgz"
say "  $STATE/backups/db-$TS.sql, code-$TS.tgz"

record_baseline

say "== 5. Apply"
APPLYING=1
sync_code "$STAGE"
bs migrate | tail -3 | sed 's/^/  /'
bs schema:seed >"$STATE/schema-seed.log" 2>&1 || { tail -20 "$STATE/schema-seed.log"; die "schema:seed failed"; }
clear_caches

say "== 6. Health check"
sleep "${HEALTH_DELAY:-3}"
health || die "health check failed"
APPLYING=0

say "== 7. Record"
snapshot >"$MANIFEST"
printf '%s %s\n' "$SHA" "$TS" >"$STATE/current-release"
# Keep the ten newest backups of each kind.
for kind in db code; do
  ls -t "$STATE"/backups/$kind-* 2>/dev/null | tail -n +11 | while IFS= read -r old; do rm -f "$old"; done
done
say "Deployed $SHA"
