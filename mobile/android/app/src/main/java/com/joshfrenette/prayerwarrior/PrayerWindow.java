package com.joshfrenette.prayerwarrior;

import java.time.ZonedDateTime;

// Local civil time, independent of the user's optional notification schedule.
// Keys match REMINDERS in src/lib/reminders.ts and the iPhone widget.
enum PrayerWindow {
    MORNING(5, "morning", R.string.widget_morning),
    ANGELUS(12, "angelus", R.string.widget_angelus),
    MERCY(15, "mercy", R.string.widget_mercy),
    ROSARY(19, "rosary", R.string.widget_rosary),
    NIGHT(21, "night", R.string.widget_night);

    private final int start;
    final String key;
    final int title;

    PrayerWindow(int start, String key, int title) {
        this.start = start;
        this.key = key;
        this.title = title;
    }

    static PrayerWindow current(ZonedDateTime time) {
        PrayerWindow current = NIGHT;
        for (PrayerWindow prayer : values()) {
            if (time.getHour() < prayer.start) break;
            current = prayer;
        }
        return current;
    }

    static ZonedDateTime nextChange(ZonedDateTime time) {
        for (PrayerWindow prayer : values()) {
            if (time.getHour() < prayer.start) {
                return time.toLocalDate().atTime(prayer.start, 0).atZone(time.getZone());
            }
        }
        return time.toLocalDate().plusDays(1).atTime(MORNING.start, 0).atZone(time.getZone());
    }
}
