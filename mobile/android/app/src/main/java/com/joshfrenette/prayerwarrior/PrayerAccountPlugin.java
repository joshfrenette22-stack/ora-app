package com.joshfrenette.prayerwarrior;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "PrayerAccount")
public class PrayerAccountPlugin extends Plugin {
    // Only the main thread owns the browser interaction. A return may complete
    // one in-flight request; unexpected links never open a new session.
    private volatile PluginCall pending;
    private boolean leftApp;

    @PluginMethod
    public void prepare(PluginCall call) {
        if (pending != null) {
            call.reject("Sign-in is already open.", "BUSY");
            return;
        }
        try {
            JSObject response = new JSObject();
            response.put("challenge", AccountVault.prepare(getContext()));
            call.resolve(response);
        } catch (Exception failure) {
            call.reject("Cannot prepare a secure sign-in.");
        }
    }

    @PluginMethod
    public void open(PluginCall call) {
        getActivity().runOnUiThread(() -> begin(call));
    }

    void begin(PluginCall call) {
        String url = call.getString("url");
        if (!AccountLinks.allowsStart(url)) {
            call.reject("Invalid sign-in request.");
            return;
        }
        if (pending != null) {
            call.reject("Sign-in is already open.", "BUSY");
            return;
        }
        pending = call;
        leftApp = false;
        try {
            Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            browser.addCategory(Intent.CATEGORY_BROWSABLE);
            launch(browser);
        } catch (RuntimeException unavailable) {
            pending = null;
            call.reject("Cannot open the sign-in browser.");
        }
    }

    void launch(Intent browser) {
        getActivity().startActivity(browser);
    }

    void receive(String url) {
        if (pending == null) return;
        PluginCall call = pending;
        pending = null;
        if (!AccountLinks.allowsReturn(url)) {
            call.reject("Invalid sign-in response.");
            return;
        }
        JSObject response = new JSObject();
        response.put("url", url);
        call.resolve(response);
    }

    @Override protected void handleOnPause() {
        if (pending != null) leftApp = true;
    }

    @Override protected void handleOnResume() {
        // Android delivers onNewIntent before onResume. A resume with no
        // callback means the person came back without completing sign-in.
        if (pending != null && leftApp) {
            PluginCall call = pending;
            pending = null;
            call.reject("Sign-in cancelled.", "CANCELLED");
        }
    }

    @Override protected void handleOnDestroy() {
        pending = null;
    }

    // Capacitor dispatches these methods on its serial worker thread.
    @PluginMethod
    public void read(PluginCall call) {
        try {
            String value = new AccountVault(getContext(), call.getString("key")).read();
            JSObject response = new JSObject();
            response.put("value", value == null ? JSONObject.NULL : value);
            call.resolve(response);
        } catch (Exception failure) {
            call.reject("Cannot read the saved sign-in.");
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        try {
            new AccountVault(getContext(), call.getString("key")).write(call.getString("value"));
            call.resolve();
        } catch (Exception failure) {
            call.reject("Cannot save the sign-in.");
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        try {
            new AccountVault(getContext(), call.getString("key")).remove();
            call.resolve();
        } catch (Exception failure) {
            call.reject("Cannot remove the saved sign-in.");
        }
    }
}
