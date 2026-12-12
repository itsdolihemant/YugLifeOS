package in.yugtools.yuglifeos;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;

public class SplashActivity extends Activity {
    private static final long SPLASH_MS = 700L;
    private final Handler handler = new Handler();
    private boolean movedOn = false;

    private final Runnable moveOn = new Runnable() {
        @Override public void run() {
            if (movedOn) return;
            movedOn = true;
            Intent next = new Intent(SplashActivity.this, MainActivity.class);
            try {
                if (getIntent() != null && getIntent().getExtras() != null) next.putExtras(getIntent().getExtras());
            } catch (Exception e) { }
            startActivity(next);
            finish();
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(0xFF010515);
        android.widget.ImageView logo = new android.widget.ImageView(this);
        logo.setImageResource(R.drawable.ic_launcher);
        int px = (int) (120 * getResources().getDisplayMetrics().density);
        root.addView(logo, new android.widget.FrameLayout.LayoutParams(px, px, android.view.Gravity.CENTER));
        setContentView(root);
        handler.postDelayed(moveOn, SPLASH_MS);
    }

    @Override protected void onDestroy() {
        handler.removeCallbacks(moveOn);
        super.onDestroy();
    }
}
