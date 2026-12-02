package com.fajar.littleuniverse;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.io.File;

/**
 * Sekilas push: a data-only "glimpse" message. Refresh the widget right away,
 * then show a notification with the photo — or without it in private mode.
 */
public class PushService extends FirebaseMessagingService {

    static final String CHANNEL = "sekilas";

    @Override
    public void onNewToken(@NonNull String token) {
        FcmRegistrar.send(getApplicationContext(), token);
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage msg) {
        if (!"glimpse".equals(msg.getData().get("type"))) return;
        Context ctx = getApplicationContext();
        if (WidgetStore.token(ctx) == null) return;
        WidgetWorker.sync(ctx);
        notifyGlimpse(ctx);
    }

    static void ensureChannel(Context ctx) {
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Sekilas", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Foto sekilas dari pasanganmu");
        ctx.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    private static void notifyGlimpse(Context ctx) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return;
        ensureChannel(ctx);
        SharedPreferences s = WidgetStore.state(ctx);
        String name = s.getString("name", "Dia");
        boolean hidden = s.getBoolean("private", false);
        String caption = s.getString("caption", null);

        Intent open = new Intent(ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(GlimpseWidget.EXTRA_OPEN_PATH, "/glimpse");
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("sekilas dari " + name + " ♡")
            .setContentText(hidden || caption == null ? "Ada foto baru untukmu." : caption)
            .setAutoCancel(true)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setContentIntent(PendingIntent.getActivity(
                ctx, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        File photo = GlimpseWidget.photoFile(ctx);
        if (!hidden && photo.exists()) {
            Bitmap bmp = BitmapFactory.decodeFile(photo.getAbsolutePath());
            if (bmp != null) {
                b.setLargeIcon(bmp).setStyle(new NotificationCompat.BigPictureStyle().bigPicture(bmp).bigLargeIcon((Bitmap) null));
            }
        }
        try {
            NotificationManagerCompat.from(ctx).notify(1001, b.build());
        } catch (SecurityException ignored) {
            // permission revoked between the check and now
        }
    }
}
