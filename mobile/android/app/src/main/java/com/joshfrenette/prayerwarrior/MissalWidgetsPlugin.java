package com.joshfrenette.prayerwarrior;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import org.json.JSONArray;
import org.json.JSONException;

@CapacitorPlugin(name = "MissalWidgets")
public final class MissalWidgetsPlugin extends Plugin {
    @PluginMethod
    public void publicDay(PluginCall call) {
        try {
            String path = call.getData().optString("endpoint");
            String iso = call.getData().optString("date");
            LocalDate date = LocalDate.parse(iso);
            if (!date.toString().equals(iso) || !PublicCalendar.allowed(path, date, LocalDate.now())) {
                call.reject("Only today’s and tomorrow’s public calendar and readings are available.");
                return;
            }
            PublicCalendar.request(getContext(), path, date, body -> {
                if (body == null) call.reject("Calendar unavailable.");
                else {
                    JSObject result = new JSObject();
                    result.put("body", body);
                    call.resolve(result);
                }
            });
        } catch (DateTimeParseException error) {
            call.reject("Invalid public calendar request.");
        }
    }

    @PluginMethod
    public void sync(PluginCall call) {
        try {
            LocalDate date = LocalDate.parse(call.getData().optString("iso"));
            JSONArray changes = new MissalStore(getContext()).sync(date, call.getData().getJSONArray("done"),
                    call.getData().getJSONArray("ack"), call.getData().optJSONArray("days"));
            JSObject result = new JSObject();
            result.put("changes", changes);
            call.resolve(result);
            PrayerWidget.refresh(getContext());
        } catch (JSONException | DateTimeParseException e) {
            call.reject("Invalid prayer widget update.");
        }
    }
}
