#!/bin/bash
# The server pulls; GitHub never holds a server login. Runs every minute (save-some-cash-update.timer) as its own Linux user.
# A new commit goes live only if it installs and its tests pass (a second try covers a slow moment); if it then fails to start, the last good one comes back.
set -euo pipefail
cd "$HOME/app"
exec 9>"$HOME/.update.lock"; flock -n 9 || exit 0
git fetch -q origin main
new=$(git rev-parse origin/main); now=$(git rev-parse HEAD)
[ "$new" = "$now" ] && exit 0
[ "$new" = "$(cat "$HOME/.bad-commit" 2>/dev/null || true)" ] && exit 0
# never restart under a call or a search
curl -s "127.0.0.1:${PORT:-8787}/health" | grep -qE '"(calls|busy)":[1-9]' && exit 0
reject() { echo "$new" > "$HOME/.bad-commit"; echo "not deployed: $1"; exit 1; }
rm -rf "$HOME/next" "$HOME/before"; git worktree prune; git worktree add -q --detach "$HOME/next" "$new"
(cd "$HOME/next" && npm ci --ignore-scripts --silent && env -i PATH="$PATH" HOME="$HOME/next" bash -c 'npm test || npm test' > "$HOME/test.log" 2>&1) || reject "tests failed, see ~/test.log"
# everything is ready in next/: swap it in, so visitors only see a restart
swap() { git reset -q --hard "$1"; mv node_modules "$3"; mv "$2" node_modules; systemctl --user restart save-some-cash; }
swap "$new" "$HOME/next/node_modules" "$HOME/before"
git worktree remove --force "$HOME/next"
for _ in $(seq 60); do curl -sf "127.0.0.1:${PORT:-8787}/health" >/dev/null && { echo "live: $new"; exit 0; }; sleep 0.25; done
swap "$now" "$HOME/before" "$HOME/failed"; rm -rf "$HOME/failed"; reject "it did not start, went back to $now"
