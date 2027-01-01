package com.joshfrenette.prayerwarrior;

import android.app.Application;

public final class PrayerApplication extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        // Also covers cold starts for a background message. A first launch or
        // a local reminder alone never initializes Firebase.
        PrayerAnnouncementsPlugin.restore(this);
    }
}
