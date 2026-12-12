#!/usr/bin/env bash
# Builds the YugLife OS Android wrapper (in.yugtools.yuglifeos) without Gradle.
# Needs: Android SDK build-tools 34 + platform android-34, JDK 17, zip.
# Env: ANDROID_HOME, JAVA_HOME (optional), VERSION_CODE, VERSION_NAME,
#      KEYSTORE_B64_FILE + KEYSTORE_PASS_FILE to sign with the YugTools v1 key.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-$HOME/sdk}"
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
JAVAC="${JAVA_HOME:+$JAVA_HOME/bin/}javac"
OUT="${OUT_DIR:-$HERE/build}"
VERSION_CODE="${VERSION_CODE:-2}"
VERSION_NAME="${VERSION_NAME:-1.1}"

rm -rf "$OUT"; mkdir -p "$OUT/compiled" "$OUT/classes" "$OUT/dex" "$OUT/gen"

# 1. bundle the web app as the app's assets
rm -rf "$HERE/assets/www"; mkdir -p "$HERE/assets"
cp -r "$HERE/../site/yuglifeos" "$HERE/assets/www"
rm -f "$HERE/assets/www/_remtest.html"
find "$HERE/assets/www" -name '*.map' -delete

# 2. resources
"$BT/aapt2" compile --dir "$HERE/res" -o "$OUT/compiled/res.zip"
"$BT/aapt2" link -o "$OUT/app-unsigned.apk" -I "$PLATFORM" \
  --manifest "$HERE/AndroidManifest.xml" -A "$HERE/assets" \
  --java "$OUT/gen" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$OUT/compiled/res.zip"

# 3. java -> dex
find "$HERE/java" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
"$JAVAC" -source 8 -target 8 -nowarn -bootclasspath "$PLATFORM" -d "$OUT/classes" @"$OUT/sources.txt"
"$BT/d8" --release --min-api 24 --lib "$PLATFORM" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && zip -q -X "$OUT/app-unsigned.apk" classes.dex)

# 4. align (+ sign when the key is available)
"$BT/zipalign" -p -f 4 "$OUT/app-unsigned.apk" "$OUT/app-aligned.apk"
if [ -n "${KEYSTORE_B64_FILE:-}" ] && [ -n "${KEYSTORE_PASS_FILE:-}" ]; then
  KS="$OUT/yugtools-signing.jks"
  base64 -d "$KEYSTORE_B64_FILE" > "$KS"
  PASS="$(tr -d '\r\n' < "$KEYSTORE_PASS_FILE")"
  "$BT/apksigner" sign --ks "$KS" --ks-key-alias yugfinance \
    --ks-pass "pass:$PASS" --key-pass "pass:$PASS" \
    --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
    --out "$OUT/yuglifeos-$VERSION_NAME.apk" "$OUT/app-aligned.apk"
  rm -f "$KS"
  "$BT/apksigner" verify --print-certs "$OUT/yuglifeos-$VERSION_NAME.apk" | head -5
  echo "SIGNED: $OUT/yuglifeos-$VERSION_NAME.apk"
else
  cp "$OUT/app-aligned.apk" "$OUT/yuglifeos-$VERSION_NAME-unsigned.apk"
  echo "UNSIGNED: $OUT/yuglifeos-$VERSION_NAME-unsigned.apk"
fi
"$BT/aapt" dump badging "${OUT}/yuglifeos-$VERSION_NAME"*.apk | head -4
