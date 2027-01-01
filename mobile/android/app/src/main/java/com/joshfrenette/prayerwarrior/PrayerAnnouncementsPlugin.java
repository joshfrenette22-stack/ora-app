package com.joshfrenette.prayerwarrior;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailabilityLight;
import com.google.android.gms.tasks.Task;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;

@CapacitorPlugin(name = "PrayerAnnouncements")
public final class PrayerAnnouncementsPlugin extends Plugin {
    static final String TOPIC = "prayer-warrior-announcements";
    private static final String STATE = "state";
    // All transitions and Firebase completion listeners run on the main thread.
    private static Task<Void> pending;

    private static SharedPreferences settings(Context context) {
        return context.getSharedPreferences("prayer_announcements", Context.MODE_PRIVATE);
    }

    private static AnnouncementState state(Context context) {
        return AnnouncementState.valueOf(settings(context).getString(STATE, AnnouncementState.OFF.name()));
    }

    private static void save(Context context, AnnouncementState state) {
        settings(context).edit().putString(STATE, state.name()).apply();
    }

    private static boolean available(Context context) {
        // Also check the final resources, since variant overlays can replace them.
        FirebaseOptions options = FirebaseOptions.fromResource(context);
        return options != null && "prayer-warrior-notifications".equals(options.getProjectId()) &&
                "com.joshfrenette.prayerwarrior".equals(context.getPackageName()) &&
                GoogleApiAvailabilityLight.getInstance().isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS;
    }

    private static boolean permitted(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(TOPIC);
        return manager.areNotificationsEnabled() &&
                (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    static boolean enabled(Context context) {
        return state(context).optedIn() && permitted(context);
    }

    private static JSObject result(Context context) {
        boolean configured = available(context);
        JSObject data = new JSObject();
        data.put("available", configured);
        data.put("enabled", configured && enabled(context));
        return data;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(result(getContext()));
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        Boolean enable = call.getBoolean("enabled");
        if (enable == null) {
            call.reject("Choose whether to receive announcements.");
            return;
        }
        Context context = getContext().getApplicationContext();
        getActivity().runOnUiThread(() -> {
            if (enable && (!available(context) || !permitted(context))) {
                call.resolve(result(context));
                return;
            }
            save(context, state(context).choose(enable));
            // The control reflects consent immediately. Topic changes are
            // asynchronous and can stay queued while this device is offline.
            restore(context);
            call.resolve(result(context));
        });
    }

    @Override
    protected void handleOnResume() {
        restore(getContext().getApplicationContext());
    }

    static void tokenChanged(Context context) {
        if (!state(context).optedIn()) return;
        save(context, AnnouncementState.SUBSCRIBING);
        restore(context);
    }

    static void restore(Context context) {
        AnnouncementState requested = state(context);
        if (requested == AnnouncementState.OFF) return;
        if (requested.optedIn() && !permitted(context)) {
            requested = requested.choose(false);
            save(context, requested);
        }
        if (!available(context)) return;
        try {
            if (FirebaseApp.initializeApp(context) == null) return;
            FirebaseMessaging messaging = FirebaseMessaging.getInstance();
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (requested.optedIn()) {
                manager.createNotificationChannel(new NotificationChannel(TOPIC,
                        context.getString(R.string.announcements_channel_name), NotificationManager.IMPORTANCE_DEFAULT));
            } else {
                manager.cancel(AnnouncementService.NOTIFICATION_ID);
            }
            messaging.setAutoInitEnabled(requested.optedIn());
            if (pending != null || requested == AnnouncementState.ON) return;
            final AnnouncementState started = requested;
            switch (started) {
                case SUBSCRIBING: pending = messaging.subscribeToTopic(TOPIC); break;
                case UNSUBSCRIBING: pending = messaging.unsubscribeFromTopic(TOPIC); break;
                case DELETING: pending = messaging.deleteToken(); break;
                default: return;
            }
            pending.addOnCompleteListener(task -> {
                pending = null;
                if (state(context) == started) {
                    if (!task.isSuccessful()) return; // Retry on next resume.
                    save(context, started.completed());
                }
                // Respect a newer choice made during the previous request.
                restore(context);
            });
        } catch (IllegalStateException | IllegalArgumentException unavailable) {
            // Missing/invalid device configuration must not block local prayer use.
            pending = null;
        }
    }
}
