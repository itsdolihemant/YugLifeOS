package in.yugtools.yuglifeos;

import android.util.Base64;
import android.webkit.JavascriptInterface;

/** Lets the page write a file the phone can keep (exports, backups, PDFs). */
public class SaveBridge {
    private final MainActivity activity;

    SaveBridge(MainActivity a) { this.activity = a; }

    @JavascriptInterface
    public void saveText(String name, String text) {
        activity.saveFile(name, text == null ? new byte[0] : text.getBytes());
    }

    @JavascriptInterface
    public void saveBase64(String name, String b64) {
        try {
            activity.saveFile(name, Base64.decode(b64 == null ? "" : b64, Base64.DEFAULT));
        } catch (Exception e) {
            activity.saveFile(name, new byte[0]);
        }
    }
}
