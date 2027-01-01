package com.joshfrenette.prayerwarrior;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import java.time.LocalDate;
import org.json.JSONException;
import org.json.JSONObject;

// Fill only missing dates, only after first visit, when Android permits network
// work. The public day endpoint includes the citation as well as the calendar.
public final class CalendarJob extends JobService {
    private static final int ID = 53109;
    private JobParameters active;

    static void schedule(Context context, MissalStore store) {
        LocalDate now = LocalDate.now();
        if (!store.visited() || (store.day(now) != null && store.day(now.plusDays(1)) != null)) return;
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler.getPendingJob(ID) == null) {
            scheduler.schedule(new JobInfo.Builder(ID, new ComponentName(context, CalendarJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setMinimumLatency(60_000)
                    .setBackoffCriteria(30 * 60_000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL).build());
        }
    }

    static void cancel(Context context) { context.getSystemService(JobScheduler.class).cancel(ID); }

    @Override public boolean onStartJob(JobParameters params) {
        LocalDate today = LocalDate.now();
        MissalStore store = new MissalStore(this);
        if (!store.visited() || (store.day(today) != null && store.day(today.plusDays(1)) != null)) return false;
        active = params;
        fill(params, store, today, () -> fill(params, store, today.plusDays(1), () -> {
            active = null;
            PrayerWidget.refresh(this);
            jobFinished(params, store.day(today) == null || store.day(today.plusDays(1)) == null);
        }));
        return true;
    }

    private void fill(JobParameters params, MissalStore store, LocalDate date, Runnable next) {
        if (store.day(date) != null) {
            next.run();
            return;
        }
        PublicCalendar.request(this, "/api/today", date, body -> {
            if (params != active) return;
            if (body != null) {
                try {
                    JSONObject response = new JSONObject(body);
                    JSONObject day = response.getJSONObject("liturgical").put("date", date.toString())
                            .put("rules", response.optJSONArray("rules"));
                    JSONObject readings = response.optJSONObject("readings");
                    JSONObject gospel = readings == null ? null : readings.optJSONObject("gospel");
                    store.keepPublicDay(date, day.put("gospelCite", gospel == null ? "" : gospel.optString("cite")));
                } catch (JSONException ignored) { /* Keep cached days intact. */ }
            }
            next.run();
        });
    }

    @Override public boolean onStopJob(JobParameters params) {
        active = null;
        return true;
    }
}
