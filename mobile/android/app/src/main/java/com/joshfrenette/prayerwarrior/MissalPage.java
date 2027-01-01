package com.joshfrenette.prayerwarrior;

import android.content.Context;
import android.content.res.AssetManager;
import android.graphics.*;
import android.graphics.text.LineBreaker;
import android.os.Build;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Set;
import org.json.JSONObject;

// Launchers inflate RemoteViews with a restricted context that may discard a
// custom font. Render the typography and engravings here, leaving accessibility
// labels, the four independent hit areas and their actions in the native layout.
final class MissalPage {
    private static final String[] COUNTS = {"None prayed yet", "One of four prayed", "Two of four prayed",
            "Three of four prayed", "All four prayed"};
    private static final String PROMPT = "Open the book once to fill this in.";
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("EEE '·' MMM d", Locale.US);
    private static final float[] CROSS = {9,2,15,2,13.5f,10.5f,22,9,22,15,13.5f,13.5f,15,22,9,22,10.5f,13.5f,2,15,2,9,10.5f,10.5f};
    private final Context context;
    private final JSONObject day;
    private final PrayerWindow prayer;
    private final Typeface medium, bold, rubric;
    private final TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final String dateLine, prompt, office;
    private Canvas canvas;
    private Bitmap plate;
    private int ink, red, soft;
    private float width, height;
    final boolean today, ticks, ready;
    final LocalDate date;
    final Set<String> done;

    MissalPage(Context context, Class<?> kind, MissalStore store, ZonedDateTime now) {
        this.context = context;
        today = kind == TodayWidget.class;
        ticks = kind == YourDayWidget.class;
        date = now.toLocalDate();
        office = PrayerWindow.office(now.getHour());
        dateLine = DATE.format(date).toUpperCase(Locale.US);
        day = store.day(date);
        done = store.done(date);
        boolean visited = store.visited();
        ready = visited && (!today || day != null);
        prompt = visited ? "Open the book to refresh today." : PROMPT;
        prayer = PrayerWindow.current(now, day == null ? PrayerWindow.reginaCaeli(date) : day.optBoolean("reginaCaeli"));
        AssetManager assets = context.getAssets();
        medium = Typeface.createFromAsset(assets, "missal/EBGaramond-Medium.ttf");
        bold = Typeface.createFromAsset(assets, "missal/EBGaramond-SemiBold.ttf");
        rubric = Typeface.createFromAsset(assets, "missal/EBGaramond-Italic.ttf");
        if (!today && !ticks) {
            String name = ready ? prayer.plate : "lectern";
            try (InputStream image = assets.open("missal/" + name + ".png")) {
                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inSampleSize = 2;
                plate = BitmapFactory.decodeStream(image, null, opts);
            } catch (IOException ignored) {
                // A missing engraving should never prevent opening the prayer.
            }
        }
    }

    String route() { return ready && !today && !ticks ? prayer.key : "today"; }

    String description() {
        if (!ready) return "Prayer Warrior. " + prompt;
        if (today) return dateLine + ". " + day.optString("name") + ". " + MissalStore.underline(day)
                + ". " + day.optString("color") + " vestments.";
        if (ticks) return "Your day. " + COUNTS[done.size()];
        return "Suggested for this hour. " + prayer.title + ". " + prayer.line + " Begin.";
    }

    String subtitle(int i) {
        if (done.contains(MissalStore.KEYS[i])) return "Prayed";
        return switch (i) {
            case 0 -> day == null || day.optString("gospelCite").isEmpty() ? "Today’s Mass" : day.optString("gospelCite");
            case 1 -> PrayerWindow.mysteries(date);
            case 2 -> office + " now";
            default -> "Your choice";
        };
    }

    Bitmap draw(float w, float h, int sizes, boolean dark) {
        width = Math.max(115, Math.min(w, 540));
        height = Math.max(110, Math.min(h, 300));
        DisplayMetrics dm = context.getResources().getDisplayMetrics();
        // All sizes and both appearances share one binder bitmap budget. Stay
        // below a single screenful even on high-density foldables.
        float budget = (float) dm.widthPixels * dm.heightPixels / (2 * Math.max(1, Math.min(4, sizes)));
        float scale = Math.min(dm.density, (float) Math.sqrt(budget / (width * height)));
        Bitmap bitmap = Bitmap.createBitmap(Math.round(scale * width), Math.round(scale * height), Bitmap.Config.ARGB_8888);
        canvas = new Canvas(bitmap);
        canvas.scale(scale, scale);
        ink = dark ? 0xffede5d3 : 0xff1c1815;
        red = dark ? 0xffe8705f : 0xffa51d17;
        soft = dark ? 0xffb5aa98 : 0xff5b5249;
        paint.setColor(dark ? 0xff15120f : 0xfffaf6ea);
        canvas.drawRoundRect(0, 0, width, height, 23, 23, paint);
        paint.setColor(ink);
        paint.setAlpha(217);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(1);
        canvas.drawRoundRect(6, 6, width - 6, height - 6, 17, 17, paint);
        paint.setStyle(Paint.Style.FILL);
        if (!ready && (today || ticks)) {
            capitals("Prayer Warrior", 17, 35, 19, width - 34);
            paragraph(prompt, rubric, 16, red, 17, 45, width - 34, height - 61, 3);
        } else if (today) {
            feast(dark);
        } else if (ticks) {
            grid();
        } else {
            hour();
        }
        return bitmap;
    }

    private void font(Typeface type, float size, int color) {
        paint.setTypeface(type);
        paint.setTextSize(size);
        paint.setLetterSpacing(0);
        paint.setColor(color);
    }

    private void fit(String text, float maxWidth) {
        float len = paint.measureText(text);
        if (len > maxWidth) paint.setTextSize(paint.getTextSize() * maxWidth / len);
    }

    private void paragraph(String text, Typeface type, float size, int color,
                           float x, float top, float maxWidth, float maxHeight, int maxLines) {
        if (maxHeight <= 0 || text.isEmpty()) return;
        StaticLayout layout;
        float min = Math.min(size, Math.max(12, size * .80f));
        do {
            font(type, size, color);
            StaticLayout.Builder lines = StaticLayout.Builder.obtain(text, 0, text.length(), paint, (int) maxWidth)
                    .setIncludePad(false).setLineSpacing(0, .95f).setMaxLines(maxLines)
                    .setEllipsize(TextUtils.TruncateAt.END);
            if (Build.VERSION.SDK_INT >= 29) lines.setBreakStrategy(LineBreaker.BREAK_STRATEGY_BALANCED);
            layout = lines.build();
            if (layout.getHeight() <= maxHeight && layout.getEllipsisCount(layout.getLineCount() - 1) == 0) break;
            size -= .5f;
        } while (size >= min);
        canvas.save();
        canvas.translate(x, top);
        if (layout.getHeight() > maxHeight) canvas.scale(1f, maxHeight / layout.getHeight());
        layout.draw(canvas);
        canvas.restore();
    }

    // The file has no built-in small caps. Scale the originally lower-case
    // letters while keeping the initial capitals at their full height.
    private void capitals(String text, float x, float baseline, float size, float maxWidth) {
        float length = 0;
        for (int pass = 0; pass < 2; pass++) {
            if (pass == 1 && length > maxWidth) size *= maxWidth / length;
            length = 0;
            for (char ch : text.toCharArray()) {
                font(bold, Character.isLowerCase(ch) ? size * .8f : size, ink);
                String letter = String.valueOf(Character.toUpperCase(ch));
                if (pass == 1) canvas.drawText(letter, x + length, baseline, paint);
                length += paint.measureText(letter) + size * .04f;
            }
        }
    }

    private void feast(boolean dark) {
        paint.setColor(switch (day.optString("color").toLowerCase(Locale.US)) {
            case "green" -> 0xff3f6b3c;
            case "red" -> red;
            case "violet", "purple" -> 0xff5e4a7a;
            case "rose" -> 0xffc27a93;
            default -> dark ? 0xffc9a94a : 0xff9a7a22;
        });
        canvas.drawCircle(21.5f, 23, 4.5f, paint);
        font(bold, 11.5f, red);
        paint.setLetterSpacing(.14f);
        fit(dateLine, width - 50);
        canvas.drawText(dateLine, 33, 27, paint);
        String underline = MissalStore.underline(day);
        font(rubric, 15, red);
        float tail = paint.measureText(underline) > width - 34 ? 35 : 19;
        paragraph(day.optString("name").replaceFirst(" ([IVX]+)$", "\u00a0$1"), medium, 23, MissalStore.solemnity(day) ? red : ink,
                17, 36, width - 34, height - 55 - tail, 3);
        paragraph(underline, rubric, 15, red, 17, height - 15 - tail, width - 34, tail, 2);
    }

    private void hour() {
        boolean compact = width < 244;
        float frame = compact || plate == null ? 0 : Math.min(86, width * .26f);
        if (frame > 0) {
            paint.setColor(ink);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1);
            canvas.drawRect(17, 16, 17 + frame, height - 16, paint);
            paint.setStyle(Paint.Style.FILL);
            float scale = Math.min((frame - 6) / plate.getWidth(), (height - 38) / plate.getHeight());
            float w = scale * plate.getWidth(), h = scale * plate.getHeight(), left = 17 + (frame - w) / 2;
            paint.setColorFilter(new PorterDuffColorFilter(ink, PorterDuff.Mode.SRC_IN));
            canvas.drawBitmap(plate, null, new RectF(left, (height - h)/2, left + w, (height + h)/2), paint);
            paint.setColorFilter(null);
        }
        float x = frame > 0 ? 31 + frame : 17, room = width - x - 17;
        String label = ready ? "Suggested for this hour" : "Before the first visit";
        String title = ready ? prayer.title : "Prayer Warrior";
        font(rubric, 15, red);
        fit(label, room);
        canvas.drawText(label, x, 28, paint);
        float top = 64;
        boolean two = title.equals("Divine Mercy Chaplet") && room < 248 && height >= 148;
        if (two) {
            capitals("Divine Mercy", x, 52, 24, room);
            capitals("Chaplet", x, 73, 24, room);
            top = 79;
        } else {
            capitals(title, x, 54, 25, room);
        }
        if (height - top >= 55) paragraph(ready ? prayer.line : prompt, medium, 16, ink, x, top, room, height - top - 34, 2);
        font(bold, 12, red);
        paint.setLetterSpacing(.14f);
        String action = ready ? "BEGIN" : "OPEN";
        canvas.drawText(action, x, height - 17, paint);
        float start = x + paint.measureText(action) + 5;
        paint.setStrokeWidth(1.4f);
        canvas.drawLines(new float[]{start, height-24, start+3.5f, height-21, start+3.5f, height-21, start, height-18}, paint);
    }

    private void grid() {
        float column = (width - 30) / 2, row = (height - 57) / 2;
        capitals("Your Day", 17, 31, 19, column - 2);
        font(rubric, 15, red);
        String count = COUNTS[done.size()];
        fit(count, column - 2);
        canvas.drawText(count, width - 17 - paint.measureText(count), 31, paint);
        canvas.drawRect(17, 39, width - 17, 40, paint);
        for (int i = 0; i < 4; i++) {
            float x = 17 + (i % 2) * column, y = 44 + (i / 2 + .5f) * row;
            int box = width < 298 ? 22 : 26;
            paint.setColor(ink);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1.5f);
            canvas.drawRect(x, y - box/2f, x + box, y + box/2f, paint);
            paint.setStyle(Paint.Style.FILL);
            if (done.contains(MissalStore.KEYS[i])) {
                canvas.save();
                canvas.translate(x + box/2f - 7.5f, y - 7.5f);
                canvas.scale(15f / 24, 15f / 24);
                Path cross = new Path();
                cross.moveTo(CROSS[0], CROSS[1]);
                for (int p = 2; p < CROSS.length; p += 2) cross.lineTo(CROSS[p], CROSS[p+1]);
                cross.close();
                paint.setColor(red);
                canvas.drawPath(cross, paint);
                canvas.restore();
            }
            float room = column - box - 14;
            font(medium, 17, ink);
            fit(MissalStore.TITLES[i], room);
            canvas.drawText(MissalStore.TITLES[i], x + box + 8, y - 1, paint);
            font(rubric, 13.5f, soft);
            String label = subtitle(i);
            if (i == 2 && label.endsWith(" now") && width < 308) {
                label = office;
            }
            float desired = paint.measureText(label);
            if (desired > room) paint.setTextSize(Math.max(12, 13.5f * (room - 2) / desired));
            String line = TextUtils.ellipsize(label, paint, room, TextUtils.TruncateAt.END).toString();
            canvas.drawText(line, x + box + 8, y + 14, paint);
        }
    }
}
