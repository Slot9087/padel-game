#!/bin/sh
# Builds the signed Google Play upload file (dist/<name>-release.aab) and a signed APK for
# installing straight onto a phone (dist/<name>-release.apk).
# Run from Git Bash in the project folder:   sh tools/build-release.sh
# Needs the tools under D:\Android (Java 21, Android SDK, Gradle cache) and the upload key in
# D:\Projects\padel-keys (see the README.txt there). Without the key the files come out unsigned
# and Google Play will refuse them.
# Before each new upload to Google Play, raise versionCode by 1 in android/app/build.gradle.
export JAVA_HOME="D:/Android/jdk21" ANDROID_HOME="D:/Android/sdk" GRADLE_USER_HOME="D:/Android/gradle-home"
export PATH="/d/Android/jdk21/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1

# File name comes from appName in capacitor.config.json, e.g. "Padel Mastery" -> padel-mastery
NAME=$(node -e "console.log(require('./capacitor.config.json').appName.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''))") || exit 1
KEYS="${PADEL_KEYS_DIR:-$(pwd)/../padel-keys}"
[ -f "$KEYS/keystore.properties" ] || echo "WARNING: $KEYS/keystore.properties not found. The build will be UNSIGNED."

node tools/build-www.js && npx cap sync android || exit 1
(cd android && ./gradlew.bat bundleRelease assembleRelease --no-daemon -q) || exit 1

mkdir -p dist
cp android/app/build/outputs/bundle/release/app-release.aab "dist/$NAME-release.aab" || exit 1
APK=android/app/build/outputs/apk/release/app-release.apk
[ -f "$APK" ] || APK=android/app/build/outputs/apk/release/app-release-unsigned.apk
cp "$APK" "dist/$NAME-release.apk" || exit 1
ls -la "dist/$NAME-release.aab" "dist/$NAME-release.apk"

# Check the bundle really is signed, and show which key signed it (no passwords involved).
if jarsigner -verify "dist/$NAME-release.aab" | grep -q "jar verified"; then
  echo "SIGNED: dist/$NAME-release.aab"
  keytool -printcert -jarfile "dist/$NAME-release.aab" | grep -E "Owner:|SHA256:|Valid from"
else
  echo "NOT SIGNED: dist/$NAME-release.aab (Google Play will refuse it)"; exit 1
fi
