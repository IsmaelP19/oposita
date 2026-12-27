#!/bin/sh
# Installs, or updates, the macOS task that runs backup-daily.sh every 15 minutes, and
# as soon as the copy of the iPhone changes.
#   scripts/install-daily-backup.sh [second folder]     By default, a folder in iCloud Drive
# To remove it: launchctl bootout gui/$(id -u)/com.oposita.backup, and delete the .plist file.
set -eu
cd "$(dirname "$0")/.."
label=com.oposita.backup
icloud="$HOME/Library/Mobile Documents/com~apple~CloudDocs"
copy_dir="${1:-$icloud/Oposita copias}"
plist="$HOME/Library/LaunchAgents/$label.plist"
mkdir -p backups "$HOME/Library/LaunchAgents"

rm -f "$plist"
plutil -create xml1 "$plist"
plutil -insert Label -string "$label" "$plist"
plutil -insert ProgramArguments -array "$plist"
plutil -insert ProgramArguments.0 -string /bin/sh "$plist"
plutil -insert ProgramArguments.1 -string "$PWD/scripts/backup-daily.sh" "$plist"
plutil -insert EnvironmentVariables -dictionary "$plist"
plutil -insert EnvironmentVariables.BACKUP_COPY_DIR -string "$copy_dir" "$plist"
plutil -insert RunAtLoad -bool true "$plist"
plutil -insert StartInterval -integer 900 "$plist"
plutil -insert WatchPaths -array "$plist"
plutil -insert WatchPaths.0 -string "${BACKUP_JSON_DIR:-$icloud/Oposita iPhone}/oposita-iphone.json" "$plist"
plutil -insert StandardOutPath -string "$PWD/backups/daily.log" "$plist"
plutil -insert StandardErrorPath -string "$PWD/backups/daily.log" "$plist"

launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "Tarea instalada. Segunda copia en: $copy_dir"
echo "Registro: backups/daily.log"
