package com.joshfrenette.prayerwarrior;

import android.app.Application;

public final class PrayerApplication extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        // The isolated, read-only calendar process never starts Firebase.
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            if (!getPackageName().equals(getProcessName())) return;
        } else {
            android.app.ActivityManager manager = getSystemService(android.app.ActivityManager.class);
            for (android.app.ActivityManager.RunningAppProcessInfo process : manager.getRunningAppProcesses()) {
                if (process.pid == android.os.Process.myPid() && !getPackageName().equals(process.processName)) return;
            }
        }
        // Also covers cold starts for a background message. A first launch or
        // a local reminder alone never initializes Firebase.
        PrayerAnnouncementsPlugin.restore(this);
    }
}
