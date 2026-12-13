#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 22.04/24.04 server (Oracle Cloud Always Free or any VPS):
# installs Docker from Ubuntu's own packages, opens ports 80 and 443 in the server firewall,
# and schedules the nightly database dump. Run it as a user with sudo, from the repo checkout:
#
#   bash deploy/vm/setup-server.sh
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"

echo "== Installing Docker"
sudo apt-get update -y
sudo apt-get install -y docker.io docker-compose-v2 git
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"

echo "== Opening ports 80 and 443"
# Oracle's Ubuntu images ship iptables rules that reject everything except SSH.
# (Also add ingress rules for TCP 80 and 443 in the VCN security list; see README.md.)
if command -v iptables >/dev/null; then
  for port in 80 443; do
    sudo iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 -p tcp --dport "$port" -j ACCEPT
  done
  sudo iptables -C INPUT -p udp --dport 443 -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 -p udp --dport 443 -j ACCEPT
  if command -v netfilter-persistent >/dev/null; then sudo netfilter-persistent save; fi
fi

echo "== Scheduling the nightly database dump (02:30 server time)"
CRON_LINE="30 2 * * * cd $REPO_DIR && bash deploy/vm/backup.sh >> $HOME/voxera-backup.log 2>&1"
( crontab -l 2>/dev/null | grep -v 'deploy/vm/backup.sh' ; echo "$CRON_LINE" ) | crontab -

if [ ! -f "$REPO_DIR/deploy/vm/.env" ]; then
  cp "$REPO_DIR/deploy/vm/env.example" "$REPO_DIR/deploy/vm/.env"
  chmod 600 "$REPO_DIR/deploy/vm/.env"
  echo "== Created deploy/vm/.env from the template. Fill it in before deploying."
fi

echo
echo "Done. Log out and back in (so the docker group applies), then run:"
echo "  bash deploy/vm/deploy.sh"
