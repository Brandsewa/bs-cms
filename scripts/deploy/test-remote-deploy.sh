#!/usr/bin/env bash
# Tests remote-deploy.sh against a throwaway fake install with stub `php` and `curl`.
# Needs bash, rsync, tar, sha256sum (Linux). Usage: bash scripts/deploy/test-remote-deploy.sh
# `status` is read inside the quoted expressions given to check().
# shellcheck disable=SC2034
set -uo pipefail

SCRIPT="$(cd "$(dirname "$0")" && pwd)/remote-deploy.sh"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
fails=0
check() { if eval "$2"; then echo "ok    $1"; else echo "FAIL  $1"; fails=$((fails + 1)); fi; }

mkdir -p "$T/bin"
cat >"$T/bin/php" <<'EOF'
#!/usr/bin/env bash
shift # core/bin/bs
case "$1" in
  schema:diff) echo "${STUB_SCHEMA:-Schema is up to date.}" ;;
  backup:create) mkdir -p core/storage/backups && echo "-- dump" >core/storage/backups/b.sql ;;
  migrate) [ -z "${STUB_MIGRATE_FAIL:-}" ] || exit 1; echo "Nothing to migrate." ;;
  *) : ;;
esac
EOF
cat >"$T/bin/curl" <<'EOF'
#!/usr/bin/env bash
url="${@: -1}"
case "$url" in
  http://test/\?*-before) echo -n "${STUB_HOME:-200}" ;;
  http://test/\?*-after) echo -n "${STUB_HOME_AFTER:-${STUB_HOME:-200}}" ;;
  *api/v1/collections*) echo -n 401 ;;
  */health*) echo -n "${STUB_HEALTH:-200}" ;;
  *) echo -n 200 ;;
esac
EOF
chmod +x "$T/bin/php" "$T/bin/curl"

make_install() { # $1 = dir, $2 = version label
  mkdir -p "$1"/core/{bin,src,config,storage,public/media,public/site-assets,resources/schema}
  echo "bs" >"$1/core/bin/bs"
  echo "code $2" >"$1/core/src/App.php"
  echo "config $2" >"$1/core/config/app.php"
  echo "storage $2" >"$1/core/storage/data"
  echo "media $2" >"$1/core/public/media/a.jpg"
  echo "theme $2" >"$1/core/public/site-assets/tokens.css"
  echo "embed $2" >"$1/core/public/site-assets/embed.js"
  echo "{}" >"$1/core/resources/schema/x.json"
  echo "index $2" >"$1/index.php"
  echo "htaccess $2" >"$1/.htaccess"
}
reset() {
  rm -rf "$T/live" "$T/stage" "$T/state" "$T/lock"
  make_install "$T/live" old
  echo "stale" >"$T/live/core/src/Old.php"
  make_install "$T/stage" new
}
run() { # extra env assignments as arguments
  env PATH="$T/bin:$PATH" STAGE="$T/stage" LIVE="$T/live" STATE="$T/state" LOCK_DIR="$T/lock" SHA=abc123 \
    HEALTH_BASE=http://test HEALTH_DELAY=0 MODE=deploy "$@" bash "$SCRIPT" >"$T/out" 2>&1
}
is() { [ "$(cat "$T/live/$1" 2>/dev/null)" = "$2" ]; }

reset; run; status=$?
check "first run refuses without adopt_current" '[ $status != 0 ] && is core/src/App.php "code old"'

reset; run MODE=dry-run; status=$?
check "dry run succeeds and changes nothing" '[ $status = 0 ] && is core/src/App.php "code old" && [ ! -e "$T/state/manifest.sha256" ]'

reset; run ADOPT=1; status=$?
check "deploy succeeds" '[ $status = 0 ]'
check "code, root files and assets updated" 'is core/src/App.php "code new" && is index.php "index new" && is core/public/site-assets/embed.js "embed new"'
check "stale files removed" '[ ! -e "$T/live/core/src/Old.php" ]'
check "config, storage, media and theme preserved" 'is core/config/app.php "config old" && is core/storage/data "storage old" && is core/public/media/a.jpg "media old" && is core/public/site-assets/tokens.css "theme old"'
check "backups and release record written" 'ls "$T"/state/backups/code-*.tgz "$T"/state/backups/db-*.sql >/dev/null 2>&1 && grep -q abc123 "$T/state/current-release"'
check "lock released" '[ ! -e "$T/lock" ]'

echo "hand written" >"$T/live/core/src/Slider.php"
echo "code newer" >"$T/stage/core/src/App.php"
run; status=$?
check "a file added on the server stops the deploy" '[ $status != 0 ] && grep -q "core/src/Slider.php" "$T/out" && [ -f "$T/live/core/src/Slider.php" ] && is core/src/App.php "code new"'
run ADOPT=1; status=$?
check "adopt_current overrides the drift stop" '[ $status = 0 ] && is core/src/App.php "code newer"'

reset; run ADOPT=1; run; status=$?
check "an untouched site deploys again without adopt_current" '[ $status = 0 ] && grep -q "live files match" "$T/out"'
check "no process substitution (shared hosts lack /dev/fd)" '! grep -qE "[<>]\(" "$SCRIPT"'

reset; run ADOPT=1 SYNC_THEME=1
check "sync_theme replaces the theme" 'is core/public/site-assets/tokens.css "theme new"'

reset; run ADOPT=1 'STUB_SCHEMA= - Change: {"type":"hide_field","field_handle":"x"}'; status=$?
check "data-losing schema change stops before any change" '[ $status != 0 ] && is core/src/App.php "code old"'
reset; run ADOPT=1 'STUB_SCHEMA= - Change: {"type":"add_field","field_handle":"x"}'; status=$?
check "additive schema change is allowed" '[ $status = 0 ]'

reset; run ADOPT=1 STUB_HEALTH=500; status=$?
check "failed health check rolls the code back" '[ $status != 0 ] && is core/src/App.php "code old" && is index.php "index old" && [ -f "$T/live/core/src/Old.php" ]'
check "rollback records no release and releases the lock" '[ ! -e "$T/state/current-release" ] && [ ! -e "$T/lock" ]'

reset; run ADOPT=1 STUB_MIGRATE_FAIL=1; status=$?
check "failed migration rolls the code back" '[ $status != 0 ] && is core/src/App.php "code old"'

reset; run ADOPT=1 STUB_HOME=404; status=$?
check "a site with no homepage (404 before and after) deploys" '[ $status = 0 ]'
reset; run ADOPT=1 STUB_HOME_AFTER=404; status=$?
check "a homepage that disappears rolls back" '[ $status != 0 ] && is core/src/App.php "code old"'

reset; rm "$T/live/index.php" "$T/live/.htaccess" "$T/stage/index.php" "$T/stage/.htaccess"; run ADOPT=1; status=$?
check "a layout without root files deploys" '[ $status = 0 ] && is core/src/App.php "code new"'

reset; mkdir "$T/lock"; run ADOPT=1; status=$?
check "an existing lock blocks the deploy and is kept" '[ $status != 0 ] && [ -d "$T/lock" ] && is core/src/App.php "code old"'

[ "$fails" = 0 ] || { echo "--- last output"; cat "$T/out"; }
echo "$fails failure(s)"
exit "$fails"
