package com.joshfrenette.prayerwarrior;

import java.time.LocalDate;
import java.time.ZonedDateTime;

// Local civil time. Match goodForNow.ts, independently of reminder preferences.
enum PrayerWindow {
    MORNING("morning", "Morning Prayer", "Lauds, to begin the day.", "lectern"),
    ANGELUS("angelus", "The Angelus", "Three verses and a prayer.", "angelus"),
    REGINA("regina", "The Regina Caeli", "In place of the Angelus until Pentecost.", "angelus"),
    MERCY("mercy", "Divine Mercy Chaplet", "The hour of mercy.", "mercy"),
    EVENING("evening", "Evening Prayer", "Vespers, to give thanks for the day.", "lectern"),
    NIGHT("night", "Night Prayer", "Compline, to end the day.", "compline");

    final String key, title, line, plate;

    PrayerWindow(String key, String title, String line, String plate) {
        this.key = key;
        this.title = title;
        this.line = line;
        this.plate = plate;
    }

    static PrayerWindow current(ZonedDateTime time, boolean regina) {
        int h = time.getHour();
        if (h < 4 || h >= 20) return NIGHT;
        if (h < 11) return MORNING;
        if (h < 14) return regina ? REGINA : ANGELUS;
        return h < 17 ? MERCY : EVENING;
    }

    // The shorter Your day subheading uses currentHourName in data/content.ts.
    static String office(int h) {
        if (h < 5 || h >= 21) return "Night Prayer";
        if (h < 8) return "Morning Prayer";
        if (h < 11) return "Mid-Morning";
        if (h < 14) return "Midday Prayer";
        if (h < 17) return "Mid-Afternoon";
        return "Evening Prayer";
    }

    static ZonedDateTime nextChange(ZonedDateTime time) {
        for (int hour : new int[] {4, 5, 8, 11, 14, 17, 20, 21}) {
            if (time.getHour() < hour) return time.toLocalDate().atTime(hour, 0).atZone(time.getZone());
        }
        return time.toLocalDate().plusDays(1).atStartOfDay(time.getZone());
    }

    // Same Gregorian calculation as churchYear.ts, for public calendar refreshes
    // when the app has not provided a reginaCaeli flag.
    static boolean reginaCaeli(LocalDate date) {
        int year = date.getYear();
        int a = year % 19, b = year / 100, c = year % 100;
        int d = b / 4, e = b % 4, f = (b + 8) / 25, g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30, i = c / 4, k = c % 4;
        int l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 22 * l) / 451;
        int n = h + l - 7 * m + 114;
        LocalDate easter = LocalDate.of(year, n / 31, n % 31 + 1);
        return !date.isBefore(easter) && !date.isAfter(easter.plusDays(49));
    }

    static String mysteries(LocalDate date) {
        return switch (date.getDayOfWeek()) {
            case MONDAY, SATURDAY -> "Joyful";
            case THURSDAY -> "Luminous";
            case TUESDAY, FRIDAY -> "Sorrowful";
            default -> "Glorious";
        };
    }
}
