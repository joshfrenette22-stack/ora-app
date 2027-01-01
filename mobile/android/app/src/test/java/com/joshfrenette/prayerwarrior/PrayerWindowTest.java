package com.joshfrenette.prayerwarrior;

import static org.junit.Assert.*;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.junit.Test;

public class PrayerWindowTest {
    private static final ZoneId DENVER = ZoneId.of("America/Denver");

    @Test public void everyMinuteIncludesBothNoonChoicesAndMidnightRefresh() {
        ZonedDateTime midnight = LocalDate.of(2027, 1, 1).atStartOfDay(DENVER);
        for (int minute = 0; minute < 1440; minute++) {
            ZonedDateTime now = midnight.plusMinutes(minute);
            int h = now.getHour();
            String expected = h < 4 ? "night" : h < 11 ? "morning" : h < 14 ? "angelus"
                    : h < 17 ? "mercy" : h < 20 ? "evening" : "night";
            assertEquals(expected, PrayerWindow.current(now, false).key);
            assertEquals(expected.equals("angelus") ? "regina" : expected, PrayerWindow.current(now, true).key);
            ZonedDateTime next = PrayerWindow.nextChange(now);
            assertTrue(next.isAfter(now));
            assertEquals(expected, PrayerWindow.current(next.minusSeconds(1), false).key);
            if (h >= 21) assertEquals(midnight.plusDays(1), next);
            else assertTrue(!expected.equals(PrayerWindow.current(next, false).key)
                    || !PrayerWindow.office(h).equals(PrayerWindow.office(next.getHour())));
        }
    }

    @Test public void springAndFallClockChangesKeepTheNextMorningAtFour() {
        for (int[] date : new int[][] {{3, 14}, {11, 7}}) {
            ZonedDateTime midnight = LocalDate.of(2027, date[0], date[1]).atStartOfDay(DENVER);
            assertEquals(midnight.toLocalDate().atTime(4, 0), PrayerWindow.nextChange(midnight).toLocalDateTime());
        }
    }

    @Test public void easterAndPentecostAreBothInclusive() {
        LocalDate easter = LocalDate.parse("2027-03-28");
        assertFalse(PrayerWindow.reginaCaeli(easter.minusDays(1)));
        for (int i = 0; i <= 49; i++) assertTrue(PrayerWindow.reginaCaeli(easter.plusDays(i)));
        assertFalse(PrayerWindow.reginaCaeli(easter.plusDays(50)));
    }

    @Test public void hoursFollowTheDailyPlanAtTheirOwnBoundaries() {
        for (int hour = 0; hour < 24; hour++) {
            String expected = hour < 5 ? "Night Prayer" : hour < 8 ? "Morning Prayer"
                    : hour < 11 ? "Mid-Morning" : hour < 14 ? "Midday Prayer"
                    : hour < 17 ? "Mid-Afternoon" : hour < 21 ? "Evening Prayer" : "Night Prayer";
            assertEquals(expected, PrayerWindow.office(hour));
        }
    }

    @Test public void rosaryMysteriesUseTheLocalDay() {
        String[] weekdays = {"Joyful", "Sorrowful", "Glorious", "Luminous", "Sorrowful", "Joyful", "Glorious"};
        LocalDate monday = LocalDate.of(2027, 1, 4);
        for (int i = 0; i < 7; i++) assertEquals(weekdays[i], PrayerWindow.mysteries(monday.plusDays(i)));
    }
}
