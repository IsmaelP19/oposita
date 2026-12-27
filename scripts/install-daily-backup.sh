#!/bin/sh
# Installs, or updates, the macOS task that runs backup-daily.sh every 15 minutes, and
# as soon as the copy of the iPhone or of the iPad changes.
#   scripts/install-daily-backup.sh [second folder]     By default, a folder in iCloud Drive
# To remove it: launchctl bootout gui/$(id -u)/com.oposita.backup, and delete the .plist file
# and ~/Library/Application Support/Oposita.
set -eu
cd "$(dirname "$0")/.."
label=com.oposita.backup
icloud="$HOME/Library/Mobile Documents/com~apple~CloudDocs"
copy_dir="${1:-$icloud/Oposita copias}"
plist="$HOME/Library/LaunchAgents/$label.plist"
mkdir -p backups "$HOME/Library/LaunchAgents"

# The app that runs the script, because macOS does not let a script read what the iPhone leaves in iCloud.
# It is only built again if something changed: macOS would ask for the permission again.
app="$HOME/Library/Application Support/Oposita/Oposita copias.app"
helper="$app/Contents/MacOS/oposita-copias"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
info="$work/Info.plist"
plutil -create xml1 "$info"
plutil -insert CFBundleIdentifier -string com.oposita.backup-helper "$info"
plutil -insert CFBundleName -string "Oposita copias" "$info"
plutil -insert CFBundleExecutable -string oposita-copias "$info"
plutil -insert CFBundlePackageType -string APPL "$info"
plutil -insert CFBundleShortVersionString -string 1.0 "$info"
plutil -insert LSUIElement -bool true "$info"
plutil -insert NSFileProviderDomainUsageDescription -string "Para combinar lo que estudias en el iPhone y guardar tus copias en iCloud Drive." "$info"
plutil -insert OpositaScript -string "$PWD/scripts/backup-daily.sh" "$info"
if ! cmp -s "$info" "$app/Contents/Info.plist" ||
  ! cmp -s scripts/backup-helper/main.swift "$app/Contents/Resources/main.swift"; then
  command -v swiftc >/dev/null || { echo "Hace falta Xcode, o sus herramientas: xcode-select --install" >&2; exit 1; }
  new="$work/Oposita copias.app"
  mkdir -p "$new/Contents/MacOS" "$new/Contents/Resources"
  cp "$info" "$new/Contents/Info.plist"
  cp scripts/backup-helper/main.swift "$new/Contents/Resources/main.swift"
  swiftc -O -o "$new/Contents/MacOS/oposita-copias" scripts/backup-helper/main.swift
  codesign --force --sign - "$new"
  mkdir -p "$(dirname "$app")"
  rm -rf "$app"
  mv "$new" "$app"
  echo "macOS te pedirá permiso para que «Oposita copias» acceda a iCloud Drive. Acéptalo."
fi

rm -f "$plist"
plutil -create xml1 "$plist"
plutil -insert Label -string "$label" "$plist"
plutil -insert ProgramArguments -array "$plist"
plutil -insert ProgramArguments.0 -string "$helper" "$plist"
plutil -insert EnvironmentVariables -dictionary "$plist"
plutil -insert EnvironmentVariables.BACKUP_COPY_DIR -string "$copy_dir" "$plist"
plutil -insert RunAtLoad -bool true "$plist"
plutil -insert StartInterval -integer 900 "$plist"
plutil -insert WatchPaths -array "$plist"
json_dir="${BACKUP_JSON_DIR:-$icloud/Oposita iPhone}"
plutil -insert WatchPaths.0 -string "$json_dir/oposita-iphone.json" "$plist"
plutil -insert WatchPaths.1 -string "$json_dir/oposita-ipad.json" "$plist"
plutil -insert StandardOutPath -string "$PWD/backups/daily.log" "$plist"
plutil -insert StandardErrorPath -string "$PWD/backups/daily.log" "$plist"

launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "Tarea instalada. Segunda copia en: $copy_dir"
echo "Registro: backups/daily.log"
