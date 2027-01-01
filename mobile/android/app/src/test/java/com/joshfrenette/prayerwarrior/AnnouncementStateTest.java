package com.joshfrenette.prayerwarrior;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import org.junit.Test;

public class AnnouncementStateTest {
    @Test public void defaultAndRepeatedOptOutNeverRequestARegistration() {
        assertFalse(AnnouncementState.OFF.optedIn());
        assertEquals(AnnouncementState.OFF, AnnouncementState.OFF.choose(false));
    }

    @Test public void optOutIsImmediateAndRetriesOnlyTheUnfinishedStep() {
        AnnouncementState joining = AnnouncementState.OFF.choose(true);
        assertTrue(joining.optedIn());
        assertEquals(AnnouncementState.ON, joining.completed());
        for (AnnouncementState state : new AnnouncementState[] {joining, joining.completed()}) {
            AnnouncementState leaving = state.choose(false);
            assertFalse(leaving.optedIn());
            assertEquals(AnnouncementState.UNSUBSCRIBING, leaving);
            assertEquals(leaving, leaving.choose(false));
            AnnouncementState deleting = leaving.completed();
            assertEquals(AnnouncementState.DELETING, deleting);
            assertFalse(deleting.optedIn());
            assertEquals(deleting, deleting.choose(false));
            assertEquals(AnnouncementState.OFF, deleting.completed());
        }
    }

    @Test public void changingMindDuringCleanupRequiresANewSubscription() {
        assertEquals(AnnouncementState.SUBSCRIBING, AnnouncementState.UNSUBSCRIBING.choose(true));
        assertEquals(AnnouncementState.SUBSCRIBING, AnnouncementState.DELETING.choose(true));
    }
}
