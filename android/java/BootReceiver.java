package in.yugtools.yuglifeos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A reboot or an app update clears every alarm, so put the stored reminders back. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        if (c == null) return;
        try { ReminderScheduler.restoreAll(c); } catch (Exception e) { }
    }
}
