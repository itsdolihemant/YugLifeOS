package in.yugtools.yuglifeos;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/** The reminder list the page gave us. It survives restarts; the page is the source of truth. */
final class ReminderStore {
    private static final String PREF = "yug_reminders";
    private static final String KEY = "records";

    private ReminderStore() {}

    static synchronized JSONArray load(Context c) {
        try {
            SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
            return new JSONArray(p.getString(KEY, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    static synchronized void save(Context c, JSONArray a) {
        try {
            SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
            p.edit().putString(KEY, a == null ? "[]" : a.toString()).apply();
        } catch (Exception e) { }
    }

    static JSONObject find(JSONArray a, String id) {
        if (a == null || id == null) return null;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) return o;
        }
        return null;
    }

    static void remove(JSONArray a, String id) {
        if (a == null || id == null) return;
        for (int i = a.length() - 1; i >= 0; i--) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) a.remove(i);
        }
    }
}
