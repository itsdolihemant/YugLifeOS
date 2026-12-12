#!/usr/bin/env bash
# Proves that a reminder really arrives on a phone: app closed, and after a reboot.
# Usage: verify-reminders.sh /path/to/app.apk
set -uo pipefail
APK="${1:-$RUNNER_TEMP/app.apk}"
PKG=in.yugtools.yuglifeos
mkdir -p out
say() { echo; echo "===== $* ====="; }
notif_dump() { adb shell dumpsys notification --noredact | grep -A8 "$PKG" | head -40; }

say "install $APK"
adb install -r "$APK" || { echo "INSTALL FAILED"; exit 1; }
adb shell pm list packages | grep yuglifeos || true

say "first launch without the notification permission (the prompt Hemant will see)"
adb shell pm revoke "$PKG" android.permission.POST_NOTIFICATIONS >/dev/null 2>&1 || true
adb shell am start -n "$PKG/.SplashActivity" >/dev/null
sleep 14
adb exec-out screencap -p > out/1-first-launch-permission-prompt.png
adb shell dumpsys window | grep -i mCurrentFocus | head -2 || true

say "grant the permission the way Hemant will tap Allow"
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS
adb shell am force-stop "$PKG"
sleep 2

say "TEST 1: reminder 2 minutes out, then close the app"
T0=$(date +%s)
adb shell am start -n "$PKG/.SplashActivity" --ei yugtest_seconds 150 >/dev/null
sleep 30
for i in $(seq 1 10); do adb shell dumpsys alarm | grep -qi yuglifeos && break; sleep 3; done
adb shell input keyevent KEYCODE_HOME
sleep 3
adb shell am kill "$PKG" >/dev/null 2>&1 || true
sleep 2
echo "app process: $(adb shell pidof "$PKG" || echo 'NOT RUNNING')"
echo "pending alarms:"; adb shell dumpsys alarm | grep -i yuglifeos | head -6
WAIT=$(( T0 + 150 - $(date +%s) )); [ "$WAIT" -gt 0 ] && sleep "$WAIT"
say "TEST 1 result (app was closed the whole time)"
notif_dump
adb shell cmd statusbar expand-notifications >/dev/null 2>&1 || true
sleep 4
adb exec-out screencap -p > out/2-fired-app-closed.png
adb shell cmd statusbar collapse >/dev/null 2>&1 || true
sleep 1

say "TEST 2: reminder 4 minutes out, then reboot the phone"
T1=$(date +%s)
adb shell am start -n "$PKG/.SplashActivity" --ei yugtest_seconds 300 >/dev/null
sleep 30
for i in $(seq 1 10); do adb shell dumpsys alarm | grep -qi yuglifeos && break; sleep 3; done
echo "pending alarms before reboot:"; adb shell dumpsys alarm | grep -i yuglifeos | head -6
adb reboot
adb wait-for-device
for i in $(seq 1 60); do
  B=$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')
  [ "$B" = "1" ] && break
  sleep 5
done
echo "boot completed after $(( $(date +%s) - T1 ))s"
sleep 25
say "after reboot, alarms restored by the boot receiver"
adb shell dumpsys alarm | grep -i yuglifeos | head -8
adb shell input keyevent 82 >/dev/null 2>&1 || true
WAIT=$(( T1 + 300 - $(date +%s) )); [ "$WAIT" -gt 0 ] && sleep "$WAIT"
say "TEST 2 result (fired after a phone restart)"
notif_dump
adb shell cmd statusbar expand-notifications >/dev/null 2>&1 || true
sleep 4
adb exec-out screencap -p > out/3-fired-after-reboot.png
adb shell cmd statusbar collapse >/dev/null 2>&1 || true

say "logcat (app only)"
adb logcat -d | grep -iE "yuglifeos|ReminderReceiver|AndroidRuntime" | tail -40 || true
ls -l out/
