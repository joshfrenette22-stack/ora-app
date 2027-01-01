package com.joshfrenette.prayerwarrior;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public final class AnnouncementService extends FirebaseMessagingService {
    // Separate from the IDs reserved for local reminders.
    static final int NOTIFICATION_ID = 9120;

    @Override
    public void onNewToken(String token) {
        // Let Firebase own the token. No device identifier reaches the JS app.
        new Handler(Looper.getMainLooper()).post(() ->
                PrayerAnnouncementsPlugin.tokenChanged(getApplicationContext()));
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        // FCM presents notification messages itself in the background.
        // In the foreground, accept only the public announcements topic.
        if (!("/topics/" + PrayerAnnouncementsPlugin.TOPIC).equals(message.getFrom())
                || !PrayerAnnouncementsPlugin.enabled(this)) return;
        RemoteMessage.Notification content = message.getNotification();
        if (content == null || content.getBody() == null) return;
        Intent home = new Intent(this, MainActivity.class)
                .setAction(Intent.ACTION_MAIN).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent open = PendingIntent.getActivity(this, NOTIFICATION_ID, home,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification alert = new Notification.Builder(this, PrayerAnnouncementsPlugin.TOPIC)
                .setSmallIcon(R.drawable.ic_stat_prayer)
                .setContentTitle(content.getTitle() == null ? getString(R.string.app_name) : content.getTitle())
                .setContentText(content.getBody())
                .setStyle(new Notification.BigTextStyle().bigText(content.getBody()))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build();
        try {
            getSystemService(NotificationManager.class).notify(NOTIFICATION_ID, alert);
        } catch (SecurityException ignored) {
            // Permission was revoked between the check and delivery.
        }
    }
}
