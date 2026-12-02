#!/usr/bin/env bash
# Rehearses the in-dashboard update under the simulator's real web server, PHP and database.
# It changes the simulator install only. Run from Git Bash in the repository root, after:
#   bash tools/build-release rehearsal
#   (a simulator install must exist: see scripts/deploy/rehearse-in-sim.sh)
# Usage: bash scripts/update/rehearse-in-sim.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1
C="${SIM_CONTAINER:-bs-sim-mysql-ols}"
ZIP="${1:-build/bs-cms-rehearsal-shared.zip}"
[ -f "$ZIP" ] || { echo "Build the release first: bash tools/build-release rehearsal"; exit 1; }

W="$(docker exec "$C" mktemp -d /tmp/update-rehearsal.XXXXXX)"
for f in harness.php make-releases.php; do
  tr -d '\r' <"scripts/update/sim/$f" | docker exec -i "$C" sh -c "cat >$W/$f"
done
docker exec -i "$C" sh -c "cat >$W/base.zip" <"$ZIP"

docker exec -i "$C" bash -s -- "$W" <<'INSIDE'
set -u
W="$1"
L=/var/www/vhosts/localhost
U=http://127.0.0.1
php "$W/make-releases.php" "$W/base.zip" "$W" "$L/core" || exit 1
chown -R nobody:nogroup "$W" "$L/core"
chmod 755 "$W"
/usr/local/lsws/bin/lswsctrl restart >/dev/null
sleep 4

pass=0; fail=0
check() { # label, condition
  if eval "$2"; then echo "PASS $1"; pass=$((pass + 1)); else echo "FAIL $1"; fail=$((fail + 1)); fi
}
step() { curl -s -m 200 "$U/rehearsal.php?$1"; echo; }
code() { curl -s -o /dev/null -m 60 -w '%{http_code}' "$U$1"; }
version() { sed -n "s/.*VERSION = '\([0-9.]*\)'.*/\1/p" "$L/core/src/Kernel/Application.php"; }
field() { printf '%s' "$1" | sed -n "s/.*\"$2\":\"\([^\"]*\)\".*/\1/p"; }
table() { php -r '$c = require $argv[1]; $d = $c["database"] ?? $c["db"]; $p = new PDO("mysql:host={$d["host"]};dbname=" . ($d["name"] ?? $d["database"]), $d["user"] ?? $d["username"], $d["password"] ?? $d["pass"]); echo count($p->query("SHOW TABLES LIKE \x27%rehearsal_marker\x27")->fetchAll());' "$L/core/storage/config.php"; }

start_version="$(version)"
echo "== installed $start_version"
check "site healthy before" '[ "$(code /health)" = 200 ] && [ "$(code /admin/login)" = 200 ]'

echo "== 1. good update"
r="$(step 'step=start&version=9.0.1')"; echo "$r" | cut -c1-300
t="$(field "$r" token)"
check "code swapped, awaiting finalize" '[ -n "$t" ] && [ "$(version)" = 9.0.1 ]'
check "maintenance page while unfinished" '[ "$(code /api/v1/collections)" = 503 ]'
r="$(step "step=finalize&token=$t")"
# The web server may need a moment before it runs the new code.
for _ in 1 2 3 4 5; do case "$r" in *"not running yet"*) sleep 2; r="$(step "step=finalize&token=$t")" ;; esac; done
echo "$r" | cut -c1-600
check "finalize succeeded" 'case "$r" in *\"updated\":true*) true ;; *) false ;; esac'
check "database change applied" '[ "$(table)" = 1 ]'
check "site healthy after" '[ "$(code /health)" = 200 ] && [ "$(code /admin/login)" = 200 ] && [ "$(code /api/v1/collections)" = 401 ]'
check "the app's own update route asks for sign-in" '[ "$(code /api/v1/system/updates/install)" = 401 ]'
check "web server runs the new version" '[ "$(field "$(step step=version)" version)" = 9.0.1 ]'

echo "== 2. broken database change"
r="$(step 'step=start&version=9.0.2')"; t="$(field "$r" token)"
check "started" '[ -n "$t" ]'
sleep 3
r="$(step "step=finalize&token=$t")"; echo "$r" | cut -c1-600
check "failure and its reason reported, old code restored" '[ "$(version)" = 9.0.1 ] && case "$r" in *"previous code was restored"*"broken migration"*) true ;; *) false ;; esac'
check "site healthy after rollback" '[ "$(code /api/v1/collections)" = 401 ] && [ ! -e "$L/core/storage/maintenance.lock" ]'

echo "== 3. update never finished"
r="$(step 'step=start&version=9.0.3')"; t="$(field "$r" token)"
check "started" '[ -n "$t" ] && [ "$(version)" = 9.0.3 ]'
code /health >/dev/null
check "guard leaves it alone before the deadline" '[ "$(version)" = 9.0.3 ]'
sed -i 's/"deadline":[0-9]*/"deadline":1/' "$L/core/storage/update/state.json"
code /health >/dev/null
check "next visit restores the old code" '[ "$(version)" = 9.0.1 ] && [ ! -e "$L/core/storage/maintenance.lock" ]'
sleep 3
check "site healthy after recovery" '[ "$(code /health)" = 200 ] && [ "$(code /api/v1/collections)" = 401 ]'

echo "== 4. interrupted in the middle of the swap"
r="$(step 'step=start&version=9.0.3')"
sed -i 's/"phase":"applied"/"phase":"applying"/' "$L/core/storage/update/state.json"
code /health >/dev/null
check "next visit restores at once" '[ "$(version)" = 9.0.1 ] && [ ! -e "$L/core/storage/update/guard.php" ]'

echo "== 5. shared-hosting layout (files only)"
mkdir -p "$W/shared"
php /usr/local/bin/extract.php "$W/base.zip" "$W/shared" >/dev/null
mkdir -p "$W/shared/core/storage"
# The helper writes link entries as plain files; a host's unzip makes real links, so do that here.
for link in admin media site-assets; do
  mv "$W/shared/$link" "$W/shared/$link.zip-entry" && ln -s "core/public/$link" "$W/shared/$link"
done
cat >"$W/shared.php" <<'PHP'
<?php
require $argv[1] . '/core/vendor/autoload.php';
$zip = new ZipArchive();
$zip->open($argv[2]);
mkdir($argv[3]);
$zip->extractTo($argv[3]);
file_put_contents($argv[3] . '/index.php', "<?php // new front controller: __DIR__ . '/core'\n");
$i = new BsCms\Operations\UpdateInstaller($argv[1] . '/core', $argv[1] . '/core/storage/update');
$i->apply($argv[3]);
echo str_contains(file_get_contents($argv[1] . '/index.php'), 'new front') ? 'front-updated ' : 'front-unchanged ';
$i->rollback();
echo str_contains(file_get_contents($argv[1] . '/index.php'), 'new front') ? 'not-restored' : 'restored';
PHP
r="$(php "$W/shared.php" "$W/shared" "$W/releases/v9.0.1/bs-cms-9.0.1-shared.zip" "$W/shared-release")"; echo "$r"
check "docroot front controller updated and restored" '[ "$r" = "front-updated restored" ]'
check "folder links survive" '[ -L "$W/shared/admin" ] && [ -L "$W/shared/media" ] && [ -L "$W/shared/site-assets" ]'

# The harness needs no sign-in, so leave it empty once the rehearsal is over.
: >"$L/core/public/rehearsal.php"

echo "== web server log"
grep -hiE "fatal|rolled back" /usr/local/lsws/logs/stderr.log /usr/local/lsws/logs/error.log 2>/dev/null | tail -5 | cut -c1-300
echo "$pass passed, $fail failed"
INSIDE
