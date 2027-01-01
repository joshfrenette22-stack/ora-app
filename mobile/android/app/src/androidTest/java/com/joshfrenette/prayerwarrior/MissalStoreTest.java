package com.joshfrenette.prayerwarrior;

import static org.junit.Assert.*;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.SharedPreferences;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class MissalStoreTest {
    private Context context;
    private MissalStore store;
    private final LocalDate today = LocalDate.now();

    @Before public void before() {
        context = new ContextWrapper(InstrumentationRegistry.getInstrumentation().getTargetContext()) {
            @Override public SharedPreferences getSharedPreferences(String name, int mode) {
                return super.getSharedPreferences("widget-test-" + name, MODE_PRIVATE);
            }
        };
        clear();
        store = new MissalStore(context);
    }

    @After public void clear() {
        context.getSharedPreferences(MissalStore.STORE, Context.MODE_PRIVATE).edit().clear().commit();
    }

    @Test public void tapsPersistAcrossProcessRecreationAndOnlyAcknowledgedIdsDisappear() throws Exception {
        JSONArray none = new JSONArray();
        store.sync(today, none, none, null);
        store.toggle("not-a-prayer", today);
        LocalDate older = today.minusDays(9);
        JSONObject oldTap = new JSONObject().put("id", "older").put("iso", older.toString())
                .put("on", true).put("key", "hours");
        context.getSharedPreferences(MissalStore.STORE, Context.MODE_PRIVATE).edit()
                .putString("changes", new JSONArray().put(oldTap).toString()).apply();
        store.toggle("hours", today.minusDays(1));  // stale tap cannot apply to today
        store.toggle("rosary", today);
        store = new MissalStore(context);
        JSONArray changes = store.sync(today, new JSONArray().put("devotion"), none, null);
        assertEquals(2, changes.length());
        assertEquals(older.toString(), changes.getJSONObject(0).getString("iso"));
        assertTrue(store.done(today).contains("rosary"));
        assertTrue(store.done(today).contains("devotion"));
        assertFalse(store.done(today).contains("hours"));
        store.toggle("rosary", today);
        String first = changes.getJSONObject(1).getString("id");
        changes = store.sync(today, new JSONArray().put("rosary"), new JSONArray().put(first), null);
        assertEquals(2, changes.length());
        assertFalse(changes.getJSONObject(1).getBoolean("on"));
        assertFalse(store.done(today).contains("rosary"));
        assertNotEquals(first, changes.getJSONObject(1).getString("id"));
        JSONArray ack = new JSONArray().put(changes.getJSONObject(0).getString("id"))
                .put(changes.getJSONObject(1).getString("id"));
        assertEquals(0, store.sync(today, none, ack, null).length());
    }

    @Test public void publicDaysAreDatedLimitedAndNeverMixInPrivateFields() throws Exception {
        assertFalse(store.visited());
        assertTrue(new MissalPage(context, TodayWidget.class, store, ZonedDateTime.now())
                .description().contains("Open the book once"));
        JSONArray days = new JSONArray();
        SharedPreferences.Editor history = context.getSharedPreferences(MissalStore.STORE, Context.MODE_PRIVATE).edit();
        for (int i = -7; i < 0; i++) {
            String date = today.plusDays(i).toString();
            history.putString("day-" + date, new JSONObject().put("name", "Day " + i).put("date", date).toString());
        }
        history.apply();
        for (int i = 0; i < 2; i++) {
            days.put(new JSONObject().put("date", today.plusDays(i).toString()).put("name", "Day " + i)
                    .put("private", "not-for-a-widget").put("rules", new JSONArray().put("Holy day of obligation")));
        }
        store.sync(today, new JSONArray(), new JSONArray(), days);
        assertNull(store.day(today.minusDays(7)));
        assertNull(store.day(today.plusDays(2)));
        for (int i = -6; i < 2; i++) {
            JSONObject day = store.day(today.plusDays(i));
            assertEquals("Day " + i, day.getString("name"));
            assertFalse(day.has("private"));
            if (i >= 0) assertEquals("Holy day · Mass", MissalStore.underline(day));
        }
        MissalPage next = new MissalPage(context, TodayWidget.class, store, ZonedDateTime.now().plusDays(1));
        assertTrue(next.description().contains("Day 1"));
        assertFalse(next.description().contains("Day 0"));
    }

    @Test public void wrongOrMissingDatesDoNotReplaceTheRightDay() throws Exception {
        store.keepPublicDay(today, new JSONObject().put("date", today.plusDays(1).toString()).put("name", "Wrong"));
        assertNull(store.day(today));
        store.sync(today, new JSONArray(), new JSONArray(), new JSONArray());
        assertFalse(new MissalPage(context, TodayWidget.class, store, ZonedDateTime.now()).ready);
        assertTrue(new MissalPage(context, YourDayWidget.class, store, ZonedDateTime.now()).ready);
    }

    @Test public void partialRefreshPreservesTheCitationAndInvalidSyncCannotAcknowledgeATap() throws Exception {
        JSONArray none = new JSONArray();
        JSONObject day = new JSONObject().put("date", today.toString()).put("name", "Today").put("gospelCite", "Jn 1");
        store.sync(today, none, none, new JSONArray().put(day));
        store.toggle("hours", today);
        String id = store.sync(today, none, none, new JSONArray().put(day.put("gospelCite", "")))
                .getJSONObject(0).getString("id");
        assertEquals("Jn 1", store.day(today).getString("gospelCite"));
        try {
            store.sync(today, none, new JSONArray().put(id), new JSONArray().put(day.put("date", today.plusDays(2))));
            fail("Only today and tomorrow may arrive from the app");
        } catch (org.json.JSONException expected) {
            assertEquals(id, store.sync(today, none, none, null).getJSONObject(0).getString("id"));
        }
    }

    @Test public void publicCalendarAcceptsOnlyTheTwoRoutesAndTwoDates() {
        for (String path : new String[]{"/api/today", "/api/readings"}) {
            assertTrue(PublicCalendar.allowed(path, today, today));
            assertTrue(PublicCalendar.allowed(path, today.plusDays(1), today));
            assertFalse(PublicCalendar.allowed(path, today.minusDays(1), today));
            assertFalse(PublicCalendar.allowed(path, today.plusDays(2), today));
        }
        for (String path : new String[]{"/api/tts", "/api/readings?mass=external", "//other", "/api/today/../private"}) {
            assertFalse(PublicCalendar.allowed(path, today, today));
        }
    }
}
