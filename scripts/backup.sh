#!/bin/sh
# Saves a copy of the database in backups/. Pass another Compose file for production:
#   scripts/backup.sh docker-compose.prod.yml
# A second argument chooses the file to write.
set -eu
cd "$(dirname "$0")/.."
compose_file="${1:-docker-compose.yml}"
mkdir -p backups
target="${2:-backups/oposita-$(date +%Y-%m-%d-%H%M%S).dump}"
# Under a temporary name, so that a failed copy never looks like a good one.
trap 'rm -f "$target.part"' EXIT
docker compose -f "$compose_file" exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$target.part"
mv "$target.part" "$target"
echo "Copia guardada en $target"
