package com.joshfrenette.prayerwarrior;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {
    private static boolean accountReturn(Intent intent) {
        return intent != null && AccountLinks.SCHEME.equalsIgnoreCase(intent.getScheme());
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // A fresh process has no pending login. Keep callback data out of
        // Capacitor's generic launch URL and widget routing in all cases.
        if (accountReturn(getIntent())) setIntent(new Intent(Intent.ACTION_MAIN));
        registerPlugin(PrayerAccountPlugin.class);
        registerPlugin(PrayerAnnouncementsPlugin.class);
        registerPlugin(MissalWidgetsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        if (!accountReturn(intent)) {
            super.onNewIntent(intent);
            return;
        }
        String url = intent.getDataString();
        super.onNewIntent(new Intent(Intent.ACTION_MAIN));
        if (bridge == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        PluginHandle handle = bridge.getPlugin("PrayerAccount");
        if (handle != null) ((PrayerAccountPlugin) handle.getInstance()).receive(url);
    }
}
