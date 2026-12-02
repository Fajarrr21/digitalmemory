package com.fajar.littleuniverse;

import android.content.Context;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

/** Hands this phone's FCM token to /api/widget/fcm, authenticated by the device token. */
final class FcmRegistrar {
    private static final String API = "https://" + MainActivity.OUR_HOST + "/api/widget/fcm";

    private FcmRegistrar() {}

    /** False when the APK was built without google-services.json. */
    static boolean available(Context ctx) {
        return !FirebaseApp.getApps(ctx).isEmpty();
    }

    static void register(Context ctx) {
        if (!available(ctx) || WidgetStore.token(ctx) == null) return;
        FirebaseMessaging.getInstance().getToken().addOnSuccessListener(t -> send(ctx, t));
    }

    static void send(Context ctx, String fcmToken) {
        String device = WidgetStore.token(ctx);
        if (device == null || fcmToken == null) return;
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(API).openConnection();
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setConnectTimeout(15000);
                c.setReadTimeout(15000);
                c.setRequestProperty("Authorization", "Bearer " + device);
                c.setRequestProperty("Content-Type", "application/json");
                byte[] body = new JSONObject().put("fcmToken", fcmToken).toString().getBytes("UTF-8");
                try (OutputStream os = c.getOutputStream()) { os.write(body); }
                c.getResponseCode();
                c.disconnect();
            } catch (Exception ignored) {
                // best-effort; onNewToken / next app open retries
            }
        }).start();
    }
}
