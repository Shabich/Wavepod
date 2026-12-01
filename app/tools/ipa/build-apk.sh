#!/usr/bin/env bash
# Builds an arm64-only Release .apk for sideloading (signed with the debug keystore: test use only).
set -euo pipefail

cd "$(dirname "$0")/../.."
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
if [ -z "${JAVA_HOME:-}" ]; then
  JAVA_HOME="$(/usr/libexec/java_home -v 21 2>/dev/null || /usr/libexec/java_home -v 17)"
  export JAVA_HOME
fi

(cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a)

mkdir -p tools/ipa/out
cp android/app/build/outputs/apk/release/app-release.apk tools/ipa/out/Wavepod.apk
echo "Done: app/tools/ipa/out/Wavepod.apk ($(du -h tools/ipa/out/Wavepod.apk | cut -f1))"
