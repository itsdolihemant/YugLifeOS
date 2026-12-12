package in.yugtools.yuglifeos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** Fires a reminder, then schedules the next one for repeating records. */
public class ReminderReceiver extends BroadcastReceiver {
    static final String ACTION = "in.yugtools.yuglifeos.REMIND";

    @Override
    public void onReceive(Context c, Intent intent) {
        if (c == null || intent == null) return;
        String id = intent.getStringExtra("id");
        if (id == null) return;
        JSONArray all = ReminderStore.load(c);
        JSONObject rec = ReminderStore.find(all, id);
        if (rec == null) return;

        String title = rec.optString("title", "YugLife OS");
        String body = rec.optString("body", "");
        NotificationHelper.show(c, id, title, body);

        JSONObject rep = rec.optJSONObject("repeat");
        String kind = rep == null ? "none" : rep.optString("kind", "none");
        long until = rep == null ? 0L : rep.optLong("until", 0L);

        if ("none".equals(kind)) {
            ReminderStore.remove(all, id);
            ReminderStore.save(c, all);
            return;
        }

        long at = rec.optLong("at", 0L);
        long nextAt = computeNext(at, kind);
        if (until > 0L && nextAt > until) {
            ReminderStore.remove(all, id);
            ReminderStore.save(c, all);
            return;
        }
        try {
            rec.put("at", nextAt);
            String ta = rec.optString("titleAfter", "");
            String ba = rec.optString("bodyAfter", "");
            if (ta.length() > 0) { rec.put("title", ta); rec.remove("titleAfter"); }
            if (ba.length() > 0) { rec.put("body", ba); rec.remove("bodyAfter"); }
        } catch (Exception e) { }
        ReminderStore.save(c, all);
        ReminderScheduler.set(c, rec);
    }

    static long computeNext(long at, String kind) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(at <= 0 ? System.currentTimeMillis() : at);
        if ("monthly".equals(kind)) cal.add(Calendar.MONTH, 1);
        else cal.add(Calendar.DAY_OF_MONTH, 1);
        return cal.getTimeInMillis();
    }
}
