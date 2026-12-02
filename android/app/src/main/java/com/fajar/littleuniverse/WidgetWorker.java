package com.fajar.littleuniverse;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONObject;

/** Fetches /api/widget with the device token, caches photo + text, re-renders. */
public class WidgetWorker extends Worker {

    private static final String API = "https://" + MainActivity.OUR_HOST + "/api/widget";
    private static final int SIZE = 480; // px; well under the RemoteViews bitmap budget
    private static final int MAX_BYTES = 8 * 1024 * 1024;

    public WidgetWorker(@NonNull Context ctx, @NonNull WorkerParameters params) {
        super(ctx, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        return sync(getApplicationContext()) ? Result.success() : Result.retry();
    }

    /** Fetch + cache + render. false = transient failure (worth a retry). Also used by PushService. */
    static boolean sync(Context ctx) {
        String token = WidgetStore.token(ctx);
        if (token == null) {
            GlimpseWidget.renderAll(ctx);
            return true;
        }
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(API).openConnection();
            c.setRequestProperty("Authorization", "Bearer " + token);
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            int code = c.getResponseCode();
            if (code == 401) { // released / signed out elsewhere
                WidgetStore.clear(ctx);
                GlimpseWidget.renderAll(ctx);
                return true;
            }
            if (code == 429) return true;
            if (code != 200) return false;
            JSONObject json = new JSONObject(new String(read(c.getInputStream()), "UTF-8"));

            boolean hidden = json.optBoolean("privateMode", false);
            android.content.SharedPreferences.Editor e = WidgetStore.state(ctx).edit()
                .putString("name", json.optString("partnerName", "Dia"))
                .putInt("streak", json.optInt("streak", 0))
                .putBoolean("private", hidden);

            JSONObject g = json.optJSONObject("glimpse");
            String photoUrl = g != null && !g.isNull("photoUrl") ? g.getString("photoUrl") : null;
            if (g == null || photoUrl == null) {
                e.putLong("createdAt", 0).remove("caption").apply();
                GlimpseWidget.photoFile(ctx).delete();
            } else {
                Bitmap bmp = squareRounded(download(photoUrl), hidden);
                File out = GlimpseWidget.photoFile(ctx);
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    bmp.compress(Bitmap.CompressFormat.PNG, 100, fos);
                }
                e.putLong("createdAt", parseIso(g.getString("createdAt")))
                    .putString("caption", g.isNull("caption") ? null : g.getString("caption"))
                    .putBoolean("seen", g.optBoolean("seen", false))
                    .apply();
            }
            GlimpseWidget.renderAll(ctx);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private static byte[] read(InputStream in) throws Exception {
        try (InputStream is = in; ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) > 0) {
                if (bos.size() + n > MAX_BYTES) throw new Exception("too big");
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        }
    }

    private static Bitmap download(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        byte[] bytes = read(c.getInputStream());
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
        int sample = 1;
        while (Math.min(o.outWidth, o.outHeight) / (sample * 2) >= SIZE) sample *= 2;
        o = new BitmapFactory.Options();
        o.inSampleSize = sample;
        Bitmap b = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
        if (b == null) throw new Exception("decode");
        return b;
    }

    /** Center-crop to a square, optional heavy blur (private mode), rounded corners. */
    private static Bitmap squareRounded(Bitmap src, boolean blur) {
        int side = Math.min(src.getWidth(), src.getHeight());
        Bitmap sq = Bitmap.createBitmap(src, (src.getWidth() - side) / 2, (src.getHeight() - side) / 2, side, side);
        Bitmap scaled = Bitmap.createScaledBitmap(sq, SIZE, SIZE, true);
        if (blur) { // downscale-then-upscale: a cheap, strong blur
            Bitmap tiny = Bitmap.createScaledBitmap(scaled, 12, 12, true);
            scaled = Bitmap.createScaledBitmap(tiny, SIZE, SIZE, true);
        }
        Bitmap out = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        new Canvas(out).drawRoundRect(new RectF(0, 0, SIZE, SIZE), 48, 48, p);
        return out;
    }

    private static long parseIso(String iso) {
        try {
            // "2026-12-03T10:00:00.123456+00:00" → keep up to seconds, treat as UTC.
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC"));
            return f.parse(iso.substring(0, 19)).getTime();
        } catch (Exception e) {
            return System.currentTimeMillis();
        }
    }
}
