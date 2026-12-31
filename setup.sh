#!/usr/bin/env bash
# Einmal auf dem Server ausführen: bash setup.sh [WEBORDNER]
set -euo pipefail
REPO="$(cd "$(dirname "$0")" && pwd)"
CADDYFILE="${CADDYFILE:-/etc/caddy/Caddyfile}"
stop() { echo "FEHLER: $*" >&2; exit 1; }

for tool in git rsync crontab python3; do
  command -v "$tool" >/dev/null || stop "$tool fehlt (sudo apt install git rsync cron)"
done

WEB="${1:-}"
if [ -z "$WEB" ] && [ -r "$CADDYFILE" ]; then
  # den root-Ordner nehmen, in dem die jetzige Krümellab-Startseite liegt
  while read -r dir; do
    if grep -qsE "Krümellab|Tristan · krümel.me" "$dir/index.html"; then WEB="$dir"; break; fi
  done < <(awk '$1=="root"{print $NF}' "$CADDYFILE")
fi
[ -n "$WEB" ] || stop "Website-Ordner nicht gefunden. Aufruf: bash setup.sh /pfad/zum/ordner"
[ -f "$WEB/index.html" ] || stop "in $WEB liegt keine index.html"
[ -w "$WEB" ] && [ -w "$WEB/index.html" ] || stop "kein Schreibrecht in $WEB (ls -ld \"$WEB\")"

BACKUP="$HOME/website-backup-$(date +%Y%m%d-%H%M%S)"
cp -a "$WEB" "$BACKUP"

SYNC="rsync -rlt --exclude='.git*' --exclude='*.sh' --exclude='*.py' --exclude='README.md' '$REPO/' '$WEB/'"
eval "$SYNC"
JOB="*/5 * * * * cd '$REPO' && git pull -q --ff-only && $SYNC # kruemel-portfolio"
# Spielerzahl des Minecraft-Netzwerks jede Minute nach status.json schreiben
STATUS="* * * * * python3 '$REPO/status.py' '$WEB/status.json' >/dev/null 2>&1 # kruemel-portfolio"
{ crontab -l 2>/dev/null | grep -v '# kruemel-portfolio$' || true; echo "$JOB"; echo "$STATUS"; } | crontab -

echo "Fertig. Live in: $WEB"
echo "Sicherung:       $BACKUP"
