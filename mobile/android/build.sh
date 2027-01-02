#!/bin/sh
# Builds lanternfall.apk. Needs: aapt, zipalign, apksigner, dalvik-exchange, a JDK 8 and android.jar (Ubuntu packages
# aapt apksigner zipalign dalvik-exchange openjdk-8-jdk-headless android-sdk-platform-23 or libandroid-23-java).
# The same key must sign every update, or the phone will refuse it: keep lanternfall.keystore safe.
set -e
cd "$(dirname "$0")"; GAME=$(cd ../..; pwd); OUT=${1:-$GAME/../lanternfall.apk}; KEY=${KEY:-lanternfall.keystore}; PASS=${PASS:-lanternfall}
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; JAVAC=${JAVAC:-/usr/lib/jvm/java-8-openjdk-amd64/bin/javac}
B=$(mktemp -d); mkdir -p "$B/assets/game" "$B/classes"
(cd "$GAME" && tar cf - --exclude=./mobile --exclude=./desktop --exclude=./native --exclude=./pc-login.html --exclude=./download --exclude=./news.html --exclude=./download.html --exclude=./index.html --exclude=./news.json --exclude=./assets/site --exclude=./css/site.css --exclude=./js/site.js --exclude=./help.html --exclude=./stats.html --exclude=./events.html --exclude=./ranking.html --exclude=./player.html --exclude=./data.html --exclude=./coin.html --exclude=./js/site-pages.js --exclude=./js/site-data.js --exclude=./.github --exclude=./desktop --exclude=__pycache__ --exclude='*.md' --exclude=./serve.py --exclude=./start.bat --exclude=./sw.js --exclude=./js/vendor/webllm .) | tar xf - -C "$B/assets/game"
sed -i 's#<a class="sitehome"[^>]*>[^<]*</a>##' "$B/assets/game/wiki.html"
"$JAVAC" -nowarn -source 1.7 -target 1.7 -bootclasspath "$JAR" -d "$B/classes" src/app/lanternfall/MainActivity.java
dalvik-exchange --dex --min-sdk-version=24 --output="$B/classes.dex" "$B/classes"
aapt package -f -M AndroidManifest.xml -S res -A "$B/assets" -I "$JAR" -0 arsc -F "$B/raw.apk"
(cd "$B" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 "$B/raw.apk" "$B/aligned.apk"
apksigner sign --ks "$KEY" --ks-pass "pass:$PASS" --min-sdk-version 24 --out "$OUT" "$B/aligned.apk"
rm -rf "$B" "$OUT.idsig"; echo "Built $OUT"
