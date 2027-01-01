package com.joshfrenette.prayerwarrior;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

public final class PrayerWidget extends AppWidgetProvider {
    private static final String REFRESH = "com.joshfrenette.prayerwarrior.WIDGET_REFRESH";
    private static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    private static final int WIDE_DP = 250;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (REFRESH.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action) || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, PrayerWidget.class));
            if (ids.length > 0) onUpdate(context, manager, ids);
        } else {
            super.onReceive(context, intent);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        ZonedDateTime now = ZonedDateTime.now();
        PrayerWindow prayer = PrayerWindow.current(now);
        for (int id : ids) {
            render(context, manager, id, manager.getAppWidgetOptions(id), prayer);
        }
        // One shared, inexact alarm for the next change. Never wake a sleeping
        // phone, request exact-alarm access, poll the network or keep a service alive.
        context.getSystemService(AlarmManager.class).setWindow(AlarmManager.RTC,
                PrayerWindow.nextChange(now).toInstant().toEpochMilli(),
                TimeUnit.MINUTES.toMillis(10), refreshIntent(context));
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id, options, PrayerWindow.current(ZonedDateTime.now()));
    }

    @Override
    public void onDisabled(Context context) {
        context.getSystemService(AlarmManager.class).cancel(refreshIntent(context));
    }

    private static PendingIntent refreshIntent(Context context) {
        Intent intent = new Intent(context, PrayerWidget.class).setAction(REFRESH);
        return PendingIntent.getBroadcast(context, 0, intent, FLAGS);
    }

    private static void render(Context context, AppWidgetManager manager, int id, Bundle options, PrayerWindow prayer) {
        Intent open = new Intent(context, MainActivity.class)
                .setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse("prayerwarrior://prayer/" + prayer.key))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, FLAGS);
        RemoteViews views;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Map<SizeF, RemoteViews> variants = new LinkedHashMap<>();
            variants.put(new SizeF(110, 110), card(context, prayer, tap, false));
            variants.put(new SizeF(WIDE_DP, 110), card(context, prayer, tap, true));
            views = new RemoteViews(variants);
        } else {
            views = card(context, prayer, tap, options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= WIDE_DP);
        }
        manager.updateAppWidget(id, views);
    }

    private static RemoteViews card(Context context, PrayerWindow prayer, PendingIntent tap, boolean wide) {
        RemoteViews card = new RemoteViews(context.getPackageName(), R.layout.prayer_widget);
        String title = context.getString(prayer.title);
        card.setTextViewText(R.id.prayer_title, title);
        card.setViewVisibility(R.id.prayer_cross, wide ? View.VISIBLE : View.GONE);
        card.setContentDescription(R.id.prayer_card, context.getString(R.string.widget_open, title));
        card.setOnClickPendingIntent(R.id.prayer_card, tap);
        return card;
    }
}
