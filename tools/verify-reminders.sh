#!/usr/bin/env bash
# Proves that a reminder really arrives on a phone: with the app closed, and again after a reboot.
# Everything it learns goes into out/summary.txt next to the screenshots.
APK="${1:-$RUNNER_TEMP/app.apk}"
PKG=in.yugtools.yuglifeos
mkdir -p out
SUM=out/summary.txt
: > "$SUM"
say() { echo "" | tee -a "$SUM"; echo "===== $* =====" | tee -a "$SUM"; }
run() { echo "\$ $*" >> "$SUM"; "$@" >> "$SUM" 2>&1; echo "(exit $?)" >> "$SUM"; }
alarms() { echo "-- alarms:" >> "$SUM"; adb shell dumpsys alarm 2>&1 | grep -i -A3 yuglifeos | head -20 >> "$SUM" 2>&1; }
notifs() { echo "-- notifications:" >> "$SUM"; adb shell dumpsys notification --noredact 2>&1 | grep -i -B2 -A12 yuglifeos | head -50 >> "$SUM" 2>&1; }
shots() { adb exec-out screencap -p > "out/$1"; }

say "install"
adb install -r "$APK" >> "$SUM" 2>&1 || { echo "INSTALL FAILED" | tee -a "$SUM"; exit 1; }

say "first launch without the notification permission"
adb shell pm revoke "$PKG" android.permission.POST_NOTIFICATIONS >> "$SUM" 2>&1
adb shell am start -n "$PKG/.SplashActivity" >> "$SUM" 2>&1
sleep 15
shots 1-first-launch-permission-prompt.png

say "allow notifications"
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS >> "$SUM" 2>&1
adb shell am force-stop "$PKG" >> "$SUM" 2>&1
sleep 2

say "TEST 1: reminder 2.5 minutes out, then close the app"
T0=$(date +%s)
adb shell am start -n "$PKG/.SplashActivity" --ei yugtest_seconds 150 >> "$SUM" 2>&1
sleep 30
alarms
echo "-- process after launch: $(adb shell pidof "$PKG" 2>&1)" >> "$SUM"
adb shell input keyevent KEYCODE_HOME >> "$SUM" 2>&1
sleep 3
adb shell am kill "$PKG" >> "$SUM" 2>&1
sleep 3
echo "-- process after kill: $(adb shell pidof "$PKG" 2>&1 || echo NOT-RUNNING)" >> "$SUM"
alarms
W=$(( T0 + 175 - $(date +%s) )); [ "$W" -gt 0 ] && sleep "$W"
say "TEST 1 result at $(date -u +%H:%M:%S)Z"
notifs
echo "-- logcat:" >> "$SUM"
adb logcat -d 2>&1 | grep -iE "yuglifeos|Reminder" | tail -20 >> "$SUM" 2>&1
shots 2a-app-closed-before-expand.png
adb shell cmd statusbar expand-notifications >> "$SUM" 2>&1
sleep 4
shots 2b-fired-app-closed.png
adb shell cmd statusbar collapse >> "$SUM" 2>&1

say "TEST 2: reminder 5 minutes out, then reboot"
T1=$(date +%s)
adb shell am start -n "$PKG/.SplashActivity" --ei yugtest_seconds 300 >> "$SUM" 2>&1
sleep 30
alarms
adb reboot >> "$SUM" 2>&1
adb wait-for-device >> "$SUM" 2>&1
for i in $(seq 1 60); do
  B=$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')
  [ "$B" = "1" ] && break
  sleep 5
done
echo "-- boot completed after $(( $(date +%s) - T1 ))s" >> "$SUM"
sleep 20
say "alarms restored after reboot"
alarms
adb shell input keyevent 82 >> "$SUM" 2>&1
W=$(( T1 + 330 - $(date +%s) )); [ "$W" -gt 0 ] && sleep "$W"
say "TEST 2 result at $(date -u +%H:%M:%S)Z"
notifs
adb shell cmd statusbar expand-notifications >> "$SUM" 2>&1
sleep 4
shots 3-fired-after-reboot.png
adb shell cmd statusbar collapse >> "$SUM" 2>&1

say "done"
ls -l out/ >> "$SUM" 2>&1
cat "$SUM"
