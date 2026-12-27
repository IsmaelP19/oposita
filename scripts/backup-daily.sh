#!/bin/sh
# One copy a day of the database and of private/, here and in a second folder. The task installed by
# install-daily-backup.sh runs it every hour: it does not repeat today's copy, and tries again later if
# Docker is off. The JSON copy for the iPhone is separate: it is updated whenever something changes.
#   BACKUP_COPY_DIR   second folder, outside this disk or synchronised. Empty: no second copy.
#   BACKUP_JSON_DIR   folder for the copy that the iPhone reads, written every hour if something changed.
#                     By default, "Oposita iPhone" in iCloud Drive. Nothing is written if it does not exist.
#   BACKUP_COMPOSE    Compose file. By default, the development one.
set -eu
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "$(dirname "$0")/.."
umask 077

KEEP_DAILY=14
KEEP_WEEKLY=8
WARN_AFTER_DAYS=3
daily=backups/daily
name="oposita-$(date +%Y-%m-%d).tar.gz"
week="oposita-$(date +%G-W%V).tar.gz"
mkdir -p "$daily"

log() { echo "$(date '+%Y-%m-%d %H:%M') $*"; }

work="$(mktemp -d)"
finish() {
  status=$?
  rm -rf "$work"
  if [ "$status" -ne 0 ]; then
    log "Copia no completada (¿Docker apagado?). Nuevo intento en una hora."
    if [ -z "$(find "$daily" -name 'oposita-*.tar.gz' -mtime -"$WARN_AFTER_DAYS")" ]; then
      osascript -e "display notification \"Hace más de $WARN_AFTER_DAYS días que no hay copia. Abre Docker.\" with title \"Oposita\"" || true
    fi
  fi
}
trap finish EXIT

# Copies under a temporary name, so that a half-written file never looks like a good one.
put() {
  cp "$1" "$2.part"
  mv "$2.part" "$2"
}

# Names sort by date. Only files written by this script are removed.
prune() {
  find "$1" -maxdepth 1 -name 'oposita-*.tar.gz' | sort -r | tail -n "+$(($2 + 1))" |
    while IFS= read -r old; do rm -f "$old"; done
}

store() {
  mkdir -p "$1/daily" "$1/weekly"
  [ -f "$1/daily/$name" ] || put "$daily/$name" "$1/daily/$name"
  [ -f "$1/weekly/$week" ] || put "$daily/$name" "$1/weekly/$week"
  prune "$1/daily" "$KEEP_DAILY"
  prune "$1/weekly" "$KEEP_WEEKLY"
}

if [ ! -f "$daily/$name" ]; then
  scripts/backup.sh "${BACKUP_COMPOSE:-docker-compose.yml}" "$work/oposita.dump" >/dev/null
  if [ -d private ]; then
    tar -czf "$work/$name" -C "$work" oposita.dump -C "$PWD" private
  else
    tar -czf "$work/$name" -C "$work" oposita.dump
  fi
  put "$work/$name" "$daily/$name"
  log "Copia guardada: $daily/$name"
fi

store backups
if [ -n "${BACKUP_COPY_DIR:-}" ] && [ ! -f "$BACKUP_COPY_DIR/daily/$name" ]; then
  store "$BACKUP_COPY_DIR"
  log "Segunda copia guardada: $BACKUP_COPY_DIR/daily/$name"
fi

# The bank and the progress as JSON. The API is only needed for this, so it may be off.
json_dir="${BACKUP_JSON_DIR:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/Oposita iPhone}"
json="$json_dir/oposita-mac.json"
in_api() { docker compose -f "${BACKUP_COMPOSE:-docker-compose.yml}" "$@"; }
undated() { sed 's/"exportedAt":"[^"]*"//' "$1"; }
if [ -d "$json_dir" ] && [ -n "$(in_api ps -q --status running api 2>/dev/null)" ]; then
  if in_api exec -T api node --no-deprecation dist/copy/main.js > "$work/oposita-mac.json"; then
    undated "$work/oposita-mac.json" > "$work/new"
    if [ ! -f "$json" ] || ! undated "$json" | cmp -s - "$work/new"; then
      put "$work/oposita-mac.json" "$json"
      log "Copia para el iPhone guardada: $json"
    fi
  else
    log "No se ha podido guardar la copia para el iPhone."
  fi
fi
