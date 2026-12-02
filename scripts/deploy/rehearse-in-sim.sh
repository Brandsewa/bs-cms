#!/usr/bin/env bash
# Rehearses remote-deploy.sh against the local simulator (real PHP, MySQL and web server).
# It only touches the sim container. Run from Git Bash in the repository root, after:
#   bash tools/build-release rehearsal
#   powershell .\dev\sim.ps1 reset mysql ; .\dev\sim.ps1 up mysql 8081 mysql8
#   powershell .\dev\sim.ps1 deploy mysql build\bs-cms-rehearsal.zip
# Usage: bash scripts/deploy/rehearse-in-sim.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1
C="${SIM_CONTAINER:-bs-sim-mysql-ols}"
ZIP="${1:-build/bs-cms-rehearsal.zip}"
[ -f "$ZIP" ] || { echo "Build the release first: bash tools/build-release rehearsal"; exit 1; }

tr -d '\r' <scripts/deploy/remote-deploy.sh | docker exec -i "$C" sh -c 'cat >/tmp/remote-deploy.sh'
docker exec -i "$C" sh -c 'cat >/tmp/release.zip' <"$ZIP"

docker exec -i "$C" bash -s <<'INSIDE'
set -u
L=/var/www/vhosts/localhost
W="$(mktemp -d /tmp/rehearsal.XXXXXX)"   # a fresh folder per run
command -v rsync >/dev/null || { apt-get update -qq >/dev/null && apt-get install -y -qq rsync >/dev/null 2>&1; }
mkdir -p "$W/stage" "$W/home"
php /usr/local/bin/extract.php /tmp/release.zip "$W/stage" >/dev/null
chown -R nobody:nogroup "$W" "$L/core"

pass=0; fail=0
run() { # label, expected exit (0 or 1), env assignments
  local label="$1" want="$2"; shift 2
  echo "################ $label"
  su -s /bin/bash nobody -c "env HOME=$W/home STAGE=$W/stage LIVE=$L SHA=rehearsal HEALTH_BASE=http://127.0.0.1 PHP_BIN=$(command -v php) HEALTH_DELAY=2 $* bash /tmp/remote-deploy.sh" 2>&1 | grep -vE '^\s+(>f|\*deleting)' | tail -20
  local got=${PIPESTATUS[0]}; [ "$got" = 0 ] || got=1
  if [ "$got" = "$want" ]; then echo "PASS ($label)"; pass=$((pass + 1)); else echo "FAIL ($label)"; fail=$((fail + 1)); fi
  sleep 1
}
add_file() { echo "<?php // $2" >"$1"; chown nobody:nogroup "$1"; }

run "dry run changes nothing" 0 MODE=dry-run
run "first deploy without adopt_current is refused" 1 MODE=deploy
add_file "$W/stage/core/src/RehearsalOne.php" one
run "first deploy with adopt_current" 0 MODE=deploy ADOPT=1
add_file "$L/core/src/RehearsalHandEdit.php" hand
run "file added on the server stops the deploy" 1 MODE=deploy
mv "$L/core/src/RehearsalHandEdit.php" "$W/hand-edit.bak"
add_file "$W/stage/core/src/RehearsalTwo.php" two
run "failed health check rolls back" 1 MODE=deploy HEALTH_BASE=http://127.0.0.1:9
if [ -f "$L/core/src/RehearsalTwo.php" ]; then echo "FAIL (rolled-back file still present)"; fail=$((fail + 1)); fi
run "normal deploy after the rollback" 0 MODE=deploy
for p in /health /admin/login; do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1$p"); echo "$code $p"; done
echo "$pass passed, $fail failed"
INSIDE
