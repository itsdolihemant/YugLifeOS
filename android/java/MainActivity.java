package in.yugtools.yuglifeos;

import android.app.Activity;
import android.app.AlarmManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    static final String START_URL = "https://" + AssetServer.HOST + AssetServer.PREFIX + "index.html";
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_NOTIF = 1002;

    private static final String SAVE_SHIM_JS =
        "(function(){if(window.__yugSaveShim)return;window.__yugSaveShim=1;" +
        "var orig=HTMLAnchorElement.prototype.click;" +
        "HTMLAnchorElement.prototype.click=function(){" +
        " try{ if(this.download&&this.href&&this.href.indexOf('blob:')===0){" +
        "  var name=this.download||'yuglife-file';" +
        "  fetch(this.href).then(function(r){return r.blob();}).then(function(bl){" +
        "   var fr=new FileReader();" +
        "   fr.onloadend=function(){try{var s=String(fr.result||'');var i=s.indexOf(',');" +
        "     window.SaveBridge.saveBase64(name,i>=0?s.slice(i+1):'');}catch(e){}};" +
        "   fr.readAsDataURL(bl);}); return; } }catch(e){}" +
        " return orig.apply(this,arguments);};})();";

    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        NotificationHelper.ensureChannel(this);

        webView = new WebView(this);
        setContentView(webView, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                WebResourceResponse r = AssetServer.handle(MainActivity.this, req == null ? null : req.getUrl());
                if (r != null) return r;
                return super.shouldInterceptRequest(view, req);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req == null ? null : req.getUrl();
                if (u == null) return false;
                if (AssetServer.HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                try { view.evaluateJavascript(SAVE_SHIM_JS, null); } catch (Exception e) { }
                int secs = 0;
                try { secs = getIntent().getIntExtra("yugtest_seconds", 0); } catch (Exception e) { }
                if (secs > 0) {
                    try {
                        view.evaluateJavascript("(function(){try{if(window.YRem){YRem.test(" + secs + ");return 'scheduled';}}catch(e){}return 'no';})()", null);
                    } catch (Exception e) { }
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "Choose file"), REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    fileChooserCallback = null;
                    return false;
                }
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                result.confirm();
                Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show();
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override public void run() { request.deny(); }
                });
            }
        });

        webView.addJavascriptInterface(new SaveBridge(this), "SaveBridge");
        webView.addJavascriptInterface(new ReminderBridge(this), "YugNative");

        if (savedInstanceState != null) webView.restoreState(savedInstanceState);
        else webView.loadUrl(START_URL);

        try { ReminderScheduler.restoreAll(this); } catch (Exception e) { }

        maybeAskForNotifications();
    }

    /** First launch: ask for the notification permission once, so reminders can be delivered. */
    private void maybeAskForNotifications() {
        if (Build.VERSION.SDK_INT < 33) return;
        if (NotificationHelper.allowed(this)) return;
        SharedPreferences p = getSharedPreferences("yug_reminders", MODE_PRIVATE);
        if (p.getBoolean("asked_notifications", false)) return;
        p.edit().putBoolean("asked_notifications", true).apply();
        requestReminderPermissions();
    }

    void requestReminderPermissions() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF);
                    return;
                }
                if (Build.VERSION.SDK_INT >= 31) {
                    AlarmManager am = ReminderScheduler.am(MainActivity.this);
                    if (am != null && !am.canScheduleExactAlarms()) {
                        try {
                            startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                    Uri.parse("package:" + getPackageName())));
                        } catch (Exception e) { }
                        return;
                    }
                }
                try {
                    Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                    startActivity(i);
                } catch (Exception e) { }
            }
        });
    }

    void saveFile(String name, byte[] bytes) {
        String safe = (name == null || name.length() == 0) ? "yuglife-file" : name.replaceAll("[^A-Za-z0-9._-]", "_");
        try {
            File dir = getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) dir = getFilesDir();
            if (!dir.exists()) dir.mkdirs();
            File out = new File(dir, safe);
            OutputStream os = new FileOutputStream(out);
            os.write(bytes == null ? new byte[0] : bytes);
            os.close();
            final String path = out.getAbsolutePath();
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    Toast.makeText(MainActivity.this, getString(R.string.saved_to, path), Toast.LENGTH_LONG).show();
                }
            });
        } catch (Exception e) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    Toast.makeText(MainActivity.this, "Could not save the file.", Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE_CHOOSER) {
            Uri[] result = null;
            if (res == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    result = new Uri[n];
                    for (int i = 0; i < n; i++) result[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) {
                    result = new Uri[]{data.getData()};
                }
            }
            if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(result);
            fileChooserCallback = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (webView != null) webView.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("SaveBridge");
            webView.removeJavascriptInterface("YugNative");
            webView.destroy();
        }
        super.onDestroy();
    }
}
