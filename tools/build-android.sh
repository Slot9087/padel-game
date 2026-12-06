#!/bin/sh
# Builds the Android test app into dist/padel-test.apk. Run from Git Bash: sh tools/build-android.sh
# Needs the tools installed under D:\Android (Java 21, Android SDK, Gradle cache).
export JAVA_HOME="D:/Android/jdk21" ANDROID_HOME="D:/Android/sdk" GRADLE_USER_HOME="D:/Android/gradle-home"
export PATH="/d/Android/jdk21/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
node tools/build-www.js && npx cap sync android && (cd android && ./gradlew.bat assembleDebug --no-daemon -q) || exit 1
mkdir -p dist && cp android/app/build/outputs/apk/debug/app-debug.apk dist/padel-test.apk && ls -la dist/padel-test.apk
