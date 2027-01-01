package com.joshfrenette.prayerwarrior;

import android.app.Service;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.os.*;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.CookieHandler;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.function.Consumer;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONException;
import org.json.JSONObject;

// Capacitor installs its WebView cookie jar as the app process's default
// CookieHandler. This non-exported service runs in a separate process, never
// starts Capacitor, never receives account data and never changes that default.
public final class PublicCalendar extends Service {
    private final HandlerThread network = new HandlerThread("Public calendar");
    private Messenger endpoint;

    static boolean allowed(String path, LocalDate date, LocalDate today) {
        return ("/api/today".equals(path) || "/api/readings".equals(path))
                && (today.equals(date) || today.plusDays(1).equals(date));
    }

    static void request(Context context, String path, LocalDate date, Consumer<String> callback) {
        Context app = context.getApplicationContext();
        Handler main = new Handler(Looper.getMainLooper());
        main.post(() -> {
            if (!allowed(path, date, LocalDate.now())) {
                callback.accept(null);
                return;
            }
            class Request implements ServiceConnection, Runnable {
                boolean finished;
                void finish(String body) {
                    if (finished) return;
                    finished = true;
                    main.removeCallbacks(this);
                    app.unbindService(this);
                    callback.accept(body);
                }
                @Override public void run() { finish(null); }
                @Override public void onServiceDisconnected(ComponentName name) { finish(null); }
                @Override public void onServiceConnected(ComponentName name, IBinder binder) {
                    if (finished) return;
                    Message message = Message.obtain();
                    message.getData().putString("path", path);
                    message.getData().putString("date", date.toString());
                    message.replyTo = new Messenger(new Handler(Looper.getMainLooper(), reply -> {
                        finish(reply.getData().getString("body"));
                        return true;
                    }));
                    try {
                        new Messenger(binder).send(message);
                    } catch (RemoteException e) {
                        finish(null);
                    }
                }
            }
            Request request = new Request();
            if (app.bindService(new Intent(app, PublicCalendar.class), request, Context.BIND_AUTO_CREATE)) {
                main.postDelayed(request, 25_000);
            } else {
                callback.accept(null);
            }
        });
    }

    @Override public void onCreate() {
        super.onCreate();
        network.start();
        endpoint = new Messenger(new Handler(network.getLooper(), request -> {
            Message reply = Message.obtain();
            try {
                LocalDate date = LocalDate.parse(request.getData().getString("date"));
                String path = request.getData().getString("path");
                if (allowed(path, date, LocalDate.now()) && CookieHandler.getDefault() == null) {
                    reply.getData().putString("body", fetch(path, date));
                }
            } catch (IOException | JSONException | RuntimeException ignored) {
                // Offline, stale date, bad response or no cookie isolation: fail closed.
            }
            try {
                request.replyTo.send(reply);
            } catch (RemoteException ignored) { /* The app closed. */ }
            return true;
        }));
    }

    @Override public IBinder onBind(Intent intent) { return endpoint.getBinder(); }

    @Override public void onDestroy() {
        network.quit();
        super.onDestroy();
    }

    private static String fetch(String path, LocalDate date) throws IOException, JSONException {
        URL url = new URL("https://ora-app-theta.vercel.app" + path + "?date=" + date);
        HttpsURLConnection request = (HttpsURLConnection) url.openConnection();
        request.setInstanceFollowRedirects(false);
        request.setConnectTimeout(5_000);
        request.setReadTimeout(6_000);
        request.setUseCaches(false);
        try {
            if (request.getResponseCode() != 200) throw new IOException("Calendar unavailable.");
            try (InputStream body = request.getInputStream(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[4096];
                int n;
                while ((n = body.read(buffer)) != -1) {
                    if (bytes.size() + n > 192 * 1024) throw new IOException("Unexpected calendar response.");
                    bytes.write(buffer, 0, n);
                }
                String json = bytes.toString(StandardCharsets.UTF_8.name());
                if (!date.toString().equals(new JSONObject(json).getString("date"))) throw new IOException("Wrong date.");
                return json;
            }
        } finally {
            request.disconnect();
        }
    }
}
