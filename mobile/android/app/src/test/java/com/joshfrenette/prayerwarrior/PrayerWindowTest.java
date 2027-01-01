package com.joshfrenette.prayerwarrior;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.junit.Test;

public class PrayerWindowTest {
    private static final ZoneId DENVER = ZoneId.of("America/Denver");

    @Test public void everyMinuteRoutesToTheRightPrayerAndSchedulesItsSuccessor() {
        ZonedDateTime midnight = ZonedDateTime.of(2027, 1, 1, 0, 0, 0, 0, DENVER);
        for (int minute = 0; minute < 1440; minute++) {
            ZonedDateTime now = midnight.plusMinutes(minute);
            int hour = now.getHour();
            String expected = hour < 5 ? "night" : hour < 12 ? "morning" :
                    hour < 15 ? "angelus" : hour < 19 ? "mercy" : hour < 21 ? "rosary" : "night";
            ZonedDateTime change = PrayerWindow.nextChange(now);
            assertEquals(expected, PrayerWindow.current(now).key);
            assertTrue(change.isAfter(now));
            assertEquals(expected, PrayerWindow.current(change.minusSeconds(1)).key);
            assertTrue(!expected.equals(PrayerWindow.current(change).key));
        }
    }

    @Test public void springAndFallClockChangesKeepTheNextMorningAtFive() {
        for (int[] date : new int[][] {{3, 13}, {11, 6}}) {
            ZonedDateTime night = ZonedDateTime.of(2027, date[0], date[1], 21, 25, 0, 0, DENVER);
            ZonedDateTime next = PrayerWindow.nextChange(night);
            assertEquals(night.toLocalDate().plusDays(1).atTime(5, 0), next.toLocalDateTime());
            assertEquals("morning", PrayerWindow.current(next).key);
        }
    }
}
