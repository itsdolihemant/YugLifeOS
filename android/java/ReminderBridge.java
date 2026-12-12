package in.yugtools.yuglifeos;

import android.app.AlarmManager;
import android.content.Context;
import android.os.Build;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

/** The JavaScript bridge the page uses: window.YugNative. */
public class ReminderBridge {
    private final MainActivity activity;

    ReminderBridge(MainActivity a) { this.activity = a; }

    @JavascriptInterface
    public void sync(String json) {
        try {
            JSONArray a = new JSONArray(json == null || json.length() == 0 ? "[]" : json);
            ReminderScheduler.syncAll(activity, a);
        } catch (Exception e) { }
    }

    @JavascriptInterface
    public void cancelAll() {
        try { ReminderScheduler.syncAll(activity, new JSONArray()); } catch (Exception e) { }
    }

    @JavascriptInterface
    public String status() {
        try {
            boolean notif = NotificationHelper.allowed(activity);
            boolean exact = true;
            if (Build.VERSION.SDK_INT >= 31) {
                AlarmManager am = ReminderScheduler.am(activity);
                exact = am != null && am.canScheduleExactAlarms();
            }
            JSONObject o = new JSONObject();
            o.put("notif", notif);
            o.put("exact", exact);
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("count", ReminderStore.load(activity).length());
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    @JavascriptInterface
    public String pending() {
        try { return ReminderStore.load(activity).toString(); } catch (Exception e) { return "[]"; }
    }

    @JavascriptInterface
    public void requestPermissions() {
        activity.requestReminderPermissions();
    }
}
