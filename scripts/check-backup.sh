#!/bin/sh
# Restores a daily copy into a temporary database, compares it with the current one and removes it.
# The current data is only read.
#   scripts/check-backup.sh [copy.tar.gz]     By default, the latest one in backups/daily
set -eu
cd "$(dirname "$0")/.."
compose_file="${BACKUP_COMPOSE:-docker-compose.yml}"
copy="${1:-$(find backups/daily -name 'oposita-*.tar.gz' | sort | tail -n 1)}"
[ -f "$copy" ] || { echo "No hay ninguna copia que comprobar." >&2; exit 1; }

in_db() { docker compose -f "$compose_file" exec -T db sh -c "$1"; }

test_db="oposita_check_$$"
work="$(mktemp -d)"
trap 'rm -rf "$work"; in_db "dropdb -U \"\$POSTGRES_USER\" --if-exists $test_db" </dev/null' EXIT
tar -xzf "$copy" -C "$work"

in_db "createdb -U \"\$POSTGRES_USER\" $test_db" </dev/null
in_db "pg_restore -U \"\$POSTGRES_USER\" -d $test_db --no-owner --exit-on-error" < "$work/oposita.dump"

counts='SELECT (SELECT count(*) FROM \"Question\"), (SELECT count(*) FROM \"AnswerOption\"), (SELECT count(*) FROM \"Topic\"), (SELECT count(*) FROM \"TopicDocument\"), (SELECT count(*) FROM \"TestSession\"), (SELECT count(*) FROM \"UserQuestionProgress\")'
echo "Preguntas|opciones|temas|documentos|tests|progreso"
echo "Copia:  $(in_db "psql -U \"\$POSTGRES_USER\" -At -d $test_db -c \"$counts\"" </dev/null)"
echo "Actual: $(in_db "psql -U \"\$POSTGRES_USER\" -At -d \"\$POSTGRES_DB\" -c \"$counts\"" </dev/null)"
if [ -d "$work/private" ]; then echo "private/: $(find "$work/private" -type f | wc -l | tr -d ' ') archivos"; fi
