package com.joshfrenette.prayerwarrior;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// All writes run in this process. Serialize widget taps, background calendar
// fills and app syncs so a concurrent tap cannot be hidden by an old snapshot.
final class MissalStore {
    static final String[] KEYS = {"readings", "rosary", "hours", "devotion"};
    static final String[] TITLES = {"Mass readings", "The Rosary", "The Hours", "A devotion"};
    static final String STORE = "missal_widgets";
    private final SharedPreferences prefs;

    MissalStore(Context context) {
        prefs = context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }

    static boolean validKey(String key) {
        for (String known : KEYS) if (known.equals(key)) return true;
        return false;
    }

    private static boolean inWeek(String iso, LocalDate today) {
        try {
            LocalDate day = LocalDate.parse(iso);
            return !day.isBefore(today.minusDays(6)) && !day.isAfter(today.plusDays(1));
        } catch (DateTimeParseException ignored) {
            return false;
        }
    }

    boolean visited() { return prefs.getBoolean("visited", false); }

    JSONObject day(LocalDate date) {
        String saved = prefs.getString("day-" + date, null);
        if (saved == null) return null;
        try {
            JSONObject data = new JSONObject(saved);
            return date.toString().equals(data.optString("date")) ? data : null;
        } catch (JSONException ignored) {
            return null;
        }
    }

    Set<String> done(LocalDate date) {
        return new HashSet<>(prefs.getStringSet("done-" + date, new HashSet<>()));
    }

    // Store only public fields rendered by Galaxy. In particular, never persist
    // an unfiltered bridge request, user name, session token or prayer notes.
    private void keep(SharedPreferences.Editor editor, JSONObject input, LocalDate today) throws JSONException {
        String iso = input.optString("date");
        if (!(today.toString().equals(iso) || today.plusDays(1).toString().equals(iso))
                || input.optString("name").trim().isEmpty() || input.optString("name").length() > 512
                || input.optString("label").length() > 256 || input.optString("rank").length() > 64
                || input.optString("color").length() > 32 || input.optString("gospelCite").length() > 256) {
            throw new JSONException("Invalid widget date or public fields.");
        }
        JSONObject day = new JSONObject();
        for (String field : new String[]{"date", "name", "color", "label", "rank", "gospelCite"}) {
            day.put(field, input.optString(field, ""));
        }
        LocalDate date = LocalDate.parse(iso);
        JSONObject saved = day(date);
        if (saved != null && day.optString("gospelCite").isEmpty()) {
            day.put("gospelCite", saved.optString("gospelCite"));
        }
        day.put("reginaCaeli", input.optBoolean("reginaCaeli", PrayerWindow.reginaCaeli(date)));
        JSONArray list = input.optJSONArray("rules");
        JSONArray rules = new JSONArray();
        if (list != null) {
            if (list.length() > 16) throw new JSONException("Unexpected calendar rules.");
            for (int i = 0; i < list.length(); i++) {
                JSONObject rule = list.optJSONObject(i);
                String text = rule == null ? list.optString(i) : rule.optString("label", rule.optString("name"));
                if (text.length() > 2048) throw new JSONException("Unexpected calendar rule.");
                if (!text.isEmpty()) rules.put(text);
            }
        }
        day.put("rules", rules);
        editor.putString("day-" + iso, day.toString());
    }

    private SharedPreferences.Editor prune(LocalDate today) {
        SharedPreferences.Editor editor = prefs.edit();
        for (String key : prefs.getAll().keySet()) {
            if (key.startsWith("day-") && !inWeek(key.substring(4), today)) editor.remove(key);
            if (key.startsWith("done-") && !inWeek(key.substring(5), today)) editor.remove(key);
        }
        return editor;
    }

    void keepPublicDay(LocalDate date, JSONObject input) throws JSONException {
        synchronized (MissalStore.class) {
            if (day(date) != null || !date.toString().equals(input.optString("date"))) return;
            LocalDate today = LocalDate.now();
            SharedPreferences.Editor editor = prune(today);
            keep(editor, input, today);
            editor.apply();
        }
    }

    private JSONArray pending() throws JSONException {
        return new JSONArray(prefs.getString("changes", "[]"));
    }

    void toggle(String key, LocalDate date) throws JSONException {
        synchronized (MissalStore.class) {
            if (!visited() || !validKey(key) || !date.equals(LocalDate.now())) return;
            Set<String> done = done(date);
            boolean on = !done.remove(key);
            if (on) done.add(key);
            JSONObject change = new JSONObject().put("id", UUID.randomUUID().toString())
                    .put("iso", date.toString()).put("key", key).put("on", on);
            prune(date).putStringSet("done-" + date, done)
                    .putString("changes", pending().put(change).toString()).apply();
        }
    }

    JSONArray sync(LocalDate date, JSONArray marked, JSONArray ack, JSONArray days) throws JSONException {
        synchronized (MissalStore.class) {
            LocalDate today = LocalDate.now();
            if (!date.equals(today) || marked.length() > KEYS.length || (days != null && days.length() > 2)) {
                throw new JSONException("Unexpected widget update.");
            }
            Set<String> done = new HashSet<>(), received = new HashSet<>();
            for (int i = 0; i < marked.length(); i++) {
                if (!validKey(marked.optString(i))) throw new JSONException("Unknown prayer.");
                done.add(marked.optString(i));
            }
            for (int i = 0; i < ack.length(); i++) received.add(ack.optString(i));

            JSONArray waiting = pending(), remaining = new JSONArray();
            for (int i = 0; i < waiting.length(); i++) {
                JSONObject change = waiting.getJSONObject(i);
                if (received.contains(change.getString("id"))) continue;
                remaining.put(change);
                if (date.toString().equals(change.getString("iso"))) {
                    String key = change.getString("key");
                    if (change.getBoolean("on")) done.add(key);
                    else done.remove(key);
                }
            }

            SharedPreferences.Editor editor = prune(today).putBoolean("visited", true)
                    .putString("changes", remaining.toString());
            editor.putStringSet("done-" + date, done);
            if (days != null) {
                for (int i = 0; i < days.length(); i++) {
                    keep(editor, days.getJSONObject(i), today);
                }
            }
            editor.apply();
            return remaining;
        }
    }

    static String underline(JSONObject day) {
        JSONArray rules = day.optJSONArray("rules");
        if (rules != null) {
            for (String kind : new String[] {"Fast", "No meat", "Holy day"}) {
                for (int i = 0; i < rules.length(); i++) {
                    if (rules.optString(i).startsWith(kind)) {
                        if ("Fast".equals(kind)) return "Fast · no meat";
                        return "Holy day".equals(kind) ? "Holy day · Mass" : "No meat";
                    }
                }
            }
        }
        return solemnity(day) ? "Solemnity" : day.optString("label");
    }

    static boolean solemnity(JSONObject day) { return "solemnity".equalsIgnoreCase(day.optString("rank")); }
}
