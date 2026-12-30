#!/bin/sh
# Builds the app for iPhone without signing it: SideInstaller signs it when installing.
#   mobile/make-ipa.sh Oposita.ipa [version build]
set -eu
[ $# -eq 1 ] || [ $# -eq 3 ] || { echo "Uso: $0 Oposita.ipa [versión compilación]" >&2; exit 2; }
output="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
cd "$(dirname "$0")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

npm run build:web
npx cap copy ios
xcodebuild archive -quiet -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath "$work/build" \
  -archivePath "$work/Oposita.xcarchive" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY= DEVELOPMENT_TEAM= \
  ${2:+"MARKETING_VERSION=$2" "CURRENT_PROJECT_VERSION=$3"}
mkdir "$work/Payload"
cp -R "$work/Oposita.xcarchive/Products/Applications/App.app" "$work/Payload/Oposita.app"
(cd "$work" && zip -qry Oposita.ipa Payload)
mv -f "$work/Oposita.ipa" "$output"
echo "$output"
