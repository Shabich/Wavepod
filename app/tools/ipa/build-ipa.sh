#!/usr/bin/env bash
# Builds an unsigned Release .ipa for sideloading (Sideloadly, AltStore).
# The tester's tool signs it with their own Apple ID.
set -euo pipefail

cd "$(dirname "$0")/../.."
OUT="tools/ipa/out"
BUILD="$OUT/build"
rm -rf "$OUT"
mkdir -p "$OUT"

xcodebuild \
  -workspace ios/Wavepod.xcworkspace \
  -scheme Wavepod \
  -configuration Release \
  -sdk iphoneos \
  -destination 'generic/platform=iOS' \
  -derivedDataPath "$BUILD" \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  build | tail -n 25

APP="$BUILD/Build/Products/Release-iphoneos/Wavepod.app"
[ -d "$APP" ] || { echo "Build failed: $APP not found" >&2; exit 1; }

mkdir -p "$OUT/Payload"
cp -R "$APP" "$OUT/Payload/"
(cd "$OUT" && zip -qry Wavepod.ipa Payload)
rm -rf "$OUT/Payload"

echo "Done: app/$OUT/Wavepod.ipa ($(du -h "$OUT/Wavepod.ipa" | cut -f1))"
