#!/bin/bash
# Turns a fresh Ubuntu 24.04 server into a live Save Some Cash. Run once, as root:  bash setup.sh <repo url> [hostname]
# No hostname? It gets a free one that points at the server's own IP (sslip.io), with a real HTTPS certificate.
# Holds no keys: they go into /home/cash/app/.env afterwards, by hand. Safe to run again.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
repo=$1
host=${2:-save-some-cash.$(curl -4fsS https://checkip.amazonaws.com | tr . -).sslip.io}

[ -f /swap ] || { fallocate -l 2G /swap; chmod 600 /swap; mkswap /swap; swapon /swap; echo '/swap none swap sw 0 0' >> /etc/fstab; }
apt-get update -q; apt-get install -yq curl gnupg git unattended-upgrades
key() { curl -fsSL "$1" | gpg --dearmor --yes -o "/usr/share/keyrings/$2.gpg"; }
key https://deb.nodesource.com/gpgkey/nodesource.gpg.key node
key https://dl.google.com/linux/linux_signing_key.pub chrome
key https://dl.cloudsmith.io/public/caddy/stable/gpg.key caddy
echo 'deb [signed-by=/usr/share/keyrings/node.gpg] https://deb.nodesource.com/node_22.x nodistro main' > /etc/apt/sources.list.d/node.list
echo 'deb [arch=amd64 signed-by=/usr/share/keyrings/chrome.gpg] https://dl.google.com/linux/chrome/deb/ stable main' > /etc/apt/sources.list.d/google-chrome.list
echo 'deb [signed-by=/usr/share/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main' > /etc/apt/sources.list.d/caddy.list
apt-get update -q; apt-get install -yq nodejs google-chrome-stable caddy

# the app runs as its own user, with no admin rights
id cash >/dev/null 2>&1 || useradd -m -s /bin/bash cash
chmod 750 /home/cash
loginctl enable-linger cash
as() { sudo -u cash -H env XDG_RUNTIME_DIR="/run/user/$(id -u cash)" bash -c "cd ~; $1"; }
[ -d /home/cash/app ] || as "git clone -q '$repo' app"
as "cd app && npm ci --omit=dev --ignore-scripts --silent"
[ -f /home/cash/app/.env ] || as "umask 077; sed -e 's/^PUBLIC_HOST=.*/PUBLIC_HOST=$host/' -e \"s/^STREAM_KEY=.*/STREAM_KEY=\$(openssl rand -hex 24)/\" -e \"s/^OPERATOR_CODE=.*/OPERATOR_CODE=\$(openssl rand -hex 6)/\" app/.env.example > app/.env"

printf '%s {\n\tencode gzip\n\treverse_proxy 127.0.0.1:8787\n}\n' "$host" > /etc/caddy/Caddyfile
systemctl reload-or-restart caddy
for _ in $(seq 20); do [ -S "/run/user/$(id -u cash)/bus" ] && break; sleep 1; done
as "systemctl --user link --force ~/app/deploy/save-some-cash{.service,-update.service,-update.timer} && systemctl --user daemon-reload && systemctl --user enable --now save-some-cash.service save-some-cash-update.timer"
sleep 3; curl -fsS 127.0.0.1:8787/health; echo; echo "https://$host"
