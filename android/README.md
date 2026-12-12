# YugLife OS Android app (in.yugtools.yuglifeos)

The phone app is a WebView shell around the web app in `../site/yuglifeos`. The page owns the
data and the wording; this shell only shows the page and fires the notifications the page asks for.

## What the shell adds

- `AssetServer` serves `../site/yuglifeos` at `https://appassets.androidplatform.net/assets/www/`,
  so the page keeps a real https origin (localStorage, WebCrypto, service worker) and data saved by
  1.0 stays readable.
- `ReminderBridge` (`window.YugNative`) is the JS bridge: `sync(json)`, `cancelAll()`, `status()`,
  `pending()`, `requestPermissions()`.
- `ReminderScheduler` turns each record into an `AlarmManager` exact alarm
  (`setExactAndAllowWhileIdle`, or `setAlarmClock`-free fallback when exact alarms are refused).
- `ReminderReceiver` posts the notification, then re-arms the next one for `daily` and `monthly`
  records, and drops the record when `repeat.until` has passed or the record does not repeat.
- `BootReceiver` re-arms every stored reminder after a reboot or an app update.
- `NotificationHelper` owns one high-importance channel, `yuglife_reminders`.
- `SaveBridge` writes exports/backups to the app's Downloads folder.

Reminder record shape (from the page):

```json
{"id":"lend:L1","at":1765600000000,"title":"Money due back today","body":"Ramesh has to return ₹5,000 today.",
 "repeat":{"kind":"daily","until":0},"titleAfter":"Money overdue","bodyAfter":"Ramesh still has to return ₹5,000 (due 15 Dec 2026)."}
```

`titleAfter`/`bodyAfter` replace the text from the second fire of a repeating record.

## Build

Needs Android SDK build-tools 34 + platform android-34 and JDK 17. No Gradle.

```bash
ANDROID_HOME=$HOME/sdk JAVA_HOME=$HOME/jdk17 \
  KEYSTORE_B64_FILE=/path/to/keystore.base64 KEYSTORE_PASS_FILE=/path/to/pass \
  ./build.sh
```

Without the two `KEYSTORE_*` variables it produces an unsigned APK. The release APK must be signed
with the YugTools v1 key (alias `yugfinance`) so it installs over 1.0.

## Verify on a device

`.github/workflows/apk-verify.yml` installs a release APK on an Android 14 emulator, schedules a
reminder two minutes out from inside the app, closes the app, checks the notification, then repeats
the test across a reboot and attaches screenshots.
