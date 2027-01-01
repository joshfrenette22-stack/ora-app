package com.joshfrenette.prayerwarrior;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;

// Retain the original provider's identity for existing home screens. All three
// share one local-time alarm and one calendar refresh job.
public class PrayerWidget extends AppWidgetProvider {
    private static final String REFRESH = "com.joshfrenette.prayerwarrior.WIDGET_REFRESH";
    private static final String TICK = "com.joshfrenette.prayerwarrior.WIDGET_TICK";
    private static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    private static final int[] CELLS = {R.id.tick_readings, R.id.tick_rosary, R.id.tick_hours, R.id.tick_devotion};
    private static final Class<?>[] PROVIDERS = {PrayerWidget.class, TodayWidget.class, YourDayWidget.class};

    @Override public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (TICK.equals(action)) {
            // Do not attribute a stale tap on yesterday's card to today.
            Uri data = intent.getData();
            LocalDate now = LocalDate.now();
            if (data != null && now.toString().equals(data.getHost())) {
                try {
                    new MissalStore(context).toggle(data.getLastPathSegment(), now);
                } catch (JSONException ignored) {
                    // Preserve the queue if local storage cannot be decoded.
                }
            }
            refresh(context);
        } else if (REFRESH.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_DATE_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            refresh(context);
        } else {
            super.onReceive(context, intent);
        }
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { refresh(c); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) { refresh(c); }
    @Override public void onDisabled(Context c) { refresh(c); }

    static synchronized void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ZonedDateTime now = ZonedDateTime.now();
        MissalStore store = new MissalStore(context);
        boolean installed = false;
        for (Class<?> kind : PROVIDERS) {
            for (int id : manager.getAppWidgetIds(new ComponentName(context, kind))) {
                installed = true;
                MissalPage page = new MissalPage(context, kind, store, now);
                manager.updateAppWidget(id, render(context, page, manager.getAppWidgetOptions(id)));
            }
        }
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent next = PendingIntent.getBroadcast(context, 0,
                new Intent(context, PrayerWidget.class).setAction(REFRESH), FLAGS);
        if (!installed) {
            alarms.cancel(next);
            CalendarJob.cancel(context);
            return;
        }
        alarms.setWindow(AlarmManager.RTC, PrayerWindow.nextChange(now).toInstant().toEpochMilli(),
                TimeUnit.MINUTES.toMillis(10), next);
        CalendarJob.schedule(context, store);
    }

    static RemoteViews render(Context context, MissalPage page, Bundle options) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ArrayList<SizeF> sizes = options.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes != null && !sizes.isEmpty()) {
                Map<SizeF, RemoteViews> variants = new LinkedHashMap<>();
                // Limit payload on foldables with many possible dimensions.
                for (SizeF size : sizes) {
                    if (variants.size() == 4) break;
                    variants.put(size, card(context, page, size.getWidth(), size.getHeight(), sizes.size()));
                }
                return new RemoteViews(variants);
            }
        }
        int width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, page.today ? 158 : 334);
        int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 160);
        return card(context, page, width, height, 1);
    }

    private static RemoteViews card(Context context, MissalPage page, float w, float h, int count) {
        RemoteViews card = new RemoteViews(context.getPackageName(), R.layout.prayer_widget);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // The launcher can change its theme without the app ever waking.
            card.setIcon(R.id.prayer_page, "setImageIcon",
                    Icon.createWithBitmap(page.draw(w, h, count, false)),
                    Icon.createWithBitmap(page.draw(w, h, count, true)));
        } else {
            boolean dark = (context.getResources().getConfiguration().uiMode &
                    Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            card.setImageViewBitmap(R.id.prayer_page, page.draw(w, h, count, dark));
        }
        Intent open = new Intent(context, MainActivity.class).setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse("prayerwarrior://prayer/" + page.route()))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        card.setContentDescription(R.id.prayer_card, page.description());
        card.setOnClickPendingIntent(R.id.prayer_card, PendingIntent.getActivity(context, 0, open, FLAGS));
        boolean grid = page.ticks && page.ready;
        card.setViewVisibility(R.id.prayer_grid, grid ? View.VISIBLE : View.GONE);
        if (grid) {
            for (int i = 0; i < CELLS.length; i++) {
                String key = MissalStore.KEYS[i];
                Intent tick = new Intent(context, PrayerWidget.class).setAction(TICK)
                        .setData(Uri.parse("missaltick://" + page.date + "/" + key));
                card.setOnClickPendingIntent(CELLS[i], PendingIntent.getBroadcast(context, 0, tick, FLAGS));
                card.setContentDescription(CELLS[i], MissalStore.TITLES[i] +
                        (page.done.contains(key) ? ", prayed" : ", not yet prayed. " + page.subtitle(i)));
            }
        }
        return card;
    }
}
