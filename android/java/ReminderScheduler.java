package in.yugtools.yuglifeos;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/** Turns reminder records into exact alarms. */
final class ReminderScheduler {
    private ReminderScheduler() {}

    static AlarmManager am(Context c) {
        return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    }

    static int reqCode(String id) {
        return (id == null ? 0 : (id.hashCode() & 0x7fffffff) % 100000) + 11;
    }

    static PendingIntent pi(Context c, String id) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ReminderReceiver.ACTION);
        i.putExtra("id", id);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, reqCode(id), i, flags);
    }

    static void cancel(Context c, String id) {
        AlarmManager m = am(c);
        if (m == null || id == null) return;
        try { m.cancel(pi(c, id)); } catch (Exception e) { }
    }

    static void set(Context c, JSONObject rec) {
        if (rec == null) return;
        String id = rec.optString("id");
        long at = rec.optLong("at", 0L);
        if (id == null || id.length() == 0 || at <= 0) return;
        AlarmManager m = am(c);
        if (m == null) return;
        long now = System.currentTimeMillis();
        long fire = at <= now ? now + 3000L : at;
        PendingIntent p = pi(c, id);
        try {
            if (Build.VERSION.SDK_INT >= 31 && !m.canScheduleExactAlarms()) {
                m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fire, p);
            } else if (Build.VERSION.SDK_INT >= 23) {
                m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fire, p);
            } else {
                m.setExact(AlarmManager.RTC_WAKEUP, fire, p);
            }
        } catch (SecurityException e) {
            try { m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fire, p); } catch (Exception e2) { }
        }
    }

    /** Replace the whole set: the page sends the complete list every time it syncs. */
    static void syncAll(Context c, JSONArray next) {
        JSONArray old = ReminderStore.load(c);
        for (int i = 0; i < old.length(); i++) {
            JSONObject o = old.optJSONObject(i);
            if (o != null) cancel(c, o.optString("id"));
        }
        if (next == null) next = new JSONArray();
        ReminderStore.save(c, next);
        for (int i = 0; i < next.length(); i++) {
            JSONObject o = next.optJSONObject(i);
            if (o != null) set(c, o);
        }
    }

    /** After a reboot or an app update every alarm is gone; put them all back. */
    static void restoreAll(Context c) {
        JSONArray a = ReminderStore.load(c);
        long now = System.currentTimeMillis();
        for (int i = a.length() - 1; i >= 0; i--) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) { a.remove(i); continue; }
            long at = o.optLong("at", 0L);
            JSONObject rep = o.optJSONObject("repeat");
            String kind = rep == null ? "none" : rep.optString("kind", "none");
            if (at <= 0) { a.remove(i); continue; }
            if (at < now - 24L * 3600L * 1000L && "none".equals(kind)) { a.remove(i); continue; }
            set(c, o);
        }
        ReminderStore.save(c, a);
    }
}
