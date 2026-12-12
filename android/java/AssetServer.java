package in.yugtools.yuglifeos;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;

/** Serves the bundled web app over https://appassets.androidplatform.net so the page keeps a real
 *  https origin (localStorage, WebCrypto and the service worker all keep working, and data saved by
 *  version 1.0 stays readable because the origin is unchanged). */
final class AssetServer {
    static final String HOST = "appassets.androidplatform.net";
    static final String PREFIX = "/assets/www/";

    private AssetServer() {}

    static WebResourceResponse handle(Context c, Uri u) {
        if (u == null || !HOST.equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith(PREFIX)) return null;
        String rel = path.substring(PREFIX.length());
        if (rel.length() == 0) rel = "index.html";
        if (rel.contains("..")) return notFound();
        try {
            InputStream in = c.getAssets().open("www/" + rel);
            return new WebResourceResponse(mime(rel), null, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                new ByteArrayInputStream("Not found".getBytes()));
    }

    private static String mime(String name) {
        String n = name.toLowerCase();
        if (n.endsWith(".html") || n.endsWith(".htm")) return "text/html";
        if (n.endsWith(".js") || n.endsWith(".mjs")) return "application/javascript";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".json") || n.endsWith(".webmanifest")) return "application/json";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".gif")) return "image/gif";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".ico")) return "image/x-icon";
        if (n.endsWith(".woff2")) return "font/woff2";
        if (n.endsWith(".woff")) return "font/woff";
        if (n.endsWith(".ttf")) return "font/ttf";
        if (n.endsWith(".pdf")) return "application/pdf";
        if (n.endsWith(".wasm")) return "application/wasm";
        if (n.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }
}
