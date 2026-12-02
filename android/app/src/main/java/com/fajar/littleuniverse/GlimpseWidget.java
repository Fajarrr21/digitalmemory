package com.fajar.littleuniverse;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.text.format.DateUtils;
import android.view.View;
import android.widget.RemoteViews;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.io.File;
import java.util.concurrent.TimeUnit;

/**
 * Sekilas home-screen widget: the newest photo FROM the partner, caption,
 * their name, relative time and our flame streak. Rendering only reads the
 * cached state; WidgetWorker does the network.
 */
public class GlimpseWidget extends AppWidgetProvider {

    static final String EXTRA_OPEN_PATH = "open_path";
    private static final String PERIODIC = "glimpse-widget-periodic";
    private static final String NOW = "glimpse-widget-now";

    static File photoFile(Context ctx) {
        return new File(ctx.getFilesDir(), "widget-glimpse.png");
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        renderAll(ctx);
        schedule(ctx);
        refreshNow(ctx);
    }

    @Override
    public void onEnabled(Context ctx) {
        schedule(ctx);
    }

    @Override
    public void onDisabled(Context ctx) {
        WorkManager.getInstance(ctx).cancelUniqueWork(PERIODIC);
    }

    private static Constraints online() {
        return new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
    }

    /** Backup refresh every ~30 minutes (Android won't go below 15). */
    static void schedule(Context ctx) {
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(WidgetWorker.class, 30, TimeUnit.MINUTES)
            .setConstraints(online())
            .build();
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.KEEP, req);
    }

    static void refreshNow(Context ctx) {
        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(WidgetWorker.class).setConstraints(online()).build();
        WorkManager.getInstance(ctx).enqueueUniqueWork(NOW, ExistingWorkPolicy.REPLACE, req);
    }

    static void renderAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, GlimpseWidget.class));
        if (ids.length == 0) return;
        RemoteViews views = build(ctx);
        for (int id : ids) mgr.updateAppWidget(id, views);
    }

    private static RemoteViews build(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_glimpse);
        SharedPreferences s = WidgetStore.state(ctx);

        Intent open = new Intent(ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(EXTRA_OPEN_PATH, "/glimpse");
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(
            ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        String name = s.getString("name", null);
        int streak = s.getInt("streak", 0);
        v.setTextViewText(R.id.widget_streak, "🔥 " + streak);
        v.setViewVisibility(R.id.widget_streak, streak > 0 ? View.VISIBLE : View.GONE);

        boolean linked = WidgetStore.token(ctx) != null;
        long at = s.getLong("createdAt", 0);
        File photo = photoFile(ctx);
        Bitmap bmp = linked && at > 0 && photo.exists() ? BitmapFactory.decodeFile(photo.getAbsolutePath()) : null;

        if (bmp == null) {
            v.setViewVisibility(R.id.widget_photo, View.GONE);
            v.setViewVisibility(R.id.widget_shade, View.GONE);
            v.setViewVisibility(R.id.widget_empty, View.VISIBLE);
            v.setTextViewText(R.id.widget_empty, !linked
                ? "buka app sekali\nbuat menyambungkan ♡"
                : "belum ada sekilas\ndari " + (name != null ? name : "dia") + " ♡");
            v.setViewVisibility(R.id.widget_caption, View.GONE);
            v.setViewVisibility(R.id.widget_meta, View.GONE);
            return v;
        }

        boolean hidden = s.getBoolean("private", false);
        boolean seen = s.getBoolean("seen", false);
        v.setViewVisibility(R.id.widget_empty, View.GONE);
        v.setViewVisibility(R.id.widget_photo, View.VISIBLE);
        v.setViewVisibility(R.id.widget_shade, View.VISIBLE);
        v.setImageViewBitmap(R.id.widget_photo, bmp);

        String caption = s.getString("caption", null);
        if (hidden) caption = seen ? "sekilas dari " + name + " ♡" : "ada foto baru dari " + name + " ♡";
        v.setViewVisibility(R.id.widget_caption, caption != null ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.widget_caption, caption != null ? caption : "");

        CharSequence ago = DateUtils.getRelativeTimeSpanString(at, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS);
        v.setViewVisibility(R.id.widget_meta, View.VISIBLE);
        v.setTextViewText(R.id.widget_meta, (name != null ? name : "") + " · " + ago);
        return v;
    }
}
