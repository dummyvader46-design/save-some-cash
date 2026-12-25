#!/bin/bash
# The server pulls; GitHub never holds a server login. Runs every minute (save-some-cash-update.timer) as its own Linux user.
# A new commit goes live only if it installs and its tests pass; if it then fails to start, the last good one comes back.
set -euo pipefail
cd "$HOME/app"
exec 9>"$HOME/.update.lock"; flock -n 9 || exit 0
git fetch -q origin main
new=$(git rev-parse origin/main); now=$(git rev-parse HEAD)
[ "$new" = "$now" ] && exit 0
[ "$new" = "$(cat "$HOME/.bad-commit" 2>/dev/null || true)" ] && exit 0
# never restart under a live call
curl -s "127.0.0.1:${PORT:-8787}/health" | grep -q '"calls":[1-9]' && exit 0
reject() { echo "$new" > "$HOME/.bad-commit"; echo "not deployed: $1"; exit 1; }
rm -rf "$HOME/next"; git worktree prune; git worktree add -q --detach "$HOME/next" "$new"
(cd "$HOME/next" && npm ci --silent && env -i PATH="$PATH" HOME="$HOME/next" npm test > "$HOME/test.log" 2>&1) || reject "tests failed, see ~/test.log"
git worktree remove --force "$HOME/next"
start() { git reset -q --hard "$1" && npm ci --omit=dev --silent && systemctl --user restart save-some-cash; }
start "$new"
for _ in $(seq 15); do sleep 1; curl -sf "127.0.0.1:${PORT:-8787}/health" >/dev/null && { echo "live: $new"; exit 0; }; done
start "$now"; reject "it did not start, went back to $now"
