package com.missileminion.notes;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/* Small bridge for things the web page cannot do on its own:
   system haptics (the same patterns Android uses, and they follow the phone's
   own touch-feedback setting) and hiding the status and navigation bars. */
@CapacitorPlugin(name = "NotesNative")
public class NotesNativePlugin extends Plugin {

    private int hapticFor(String type) {
        boolean r = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R;
        switch (type) {
            case "confirm": return r ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CONTEXT_CLICK;
            case "reject": return r ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
            case "heavy": return HapticFeedbackConstants.LONG_PRESS;
            case "click": return HapticFeedbackConstants.CONTEXT_CLICK;
            case "tap": return HapticFeedbackConstants.KEYBOARD_TAP;
            case "tick":
            default: return HapticFeedbackConstants.CLOCK_TICK;
        }
    }

    @PluginMethod
    public void haptic(PluginCall call) {
        final String type = call.getString("type", "tick");
        getActivity().runOnUiThread(() -> {
            View v = getBridge().getWebView();
            if (v != null) v.performHapticFeedback(hapticFor(type));
            call.resolve();
        });
    }

    @PluginMethod
    public void immersive(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            Window w = getActivity().getWindow();
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            if (on) {
                c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsetsCompat.Type.systemBars());
            } else {
                c.show(WindowInsetsCompat.Type.systemBars());
            }
            call.resolve();
        });
    }

    /* open a link in the phone's own browser (or the app that handles it) */
    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !(url.startsWith("http://") || url.startsWith("https://") || url.startsWith("mailto:") || url.startsWith("tel:"))) { call.reject("Not a link"); return; }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject("No app can open this link"); }
    }
}
