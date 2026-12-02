package com.fajar.littleuniverse;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKeys;

/** The device token lives encrypted (Android Keystore); widget display state lives in plain prefs. */
final class WidgetStore {
    private static final String SECURE = "widget_secure";
    private static final String STATE = "widget_state";
    private static final String TOKEN = "device_token";

    private WidgetStore() {}

    private static SharedPreferences secure(Context ctx) throws Exception {
        String key = MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC);
        return EncryptedSharedPreferences.create(
            SECURE, key, ctx,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
    }

    static String token(Context ctx) {
        try { return secure(ctx).getString(TOKEN, null); } catch (Exception e) { return null; }
    }

    static void setToken(Context ctx, String token) throws Exception {
        secure(ctx).edit().putString(TOKEN, token).apply();
    }

    static void clear(Context ctx) {
        try { secure(ctx).edit().clear().apply(); } catch (Exception ignored) {}
        state(ctx).edit().clear().apply();
        GlimpseWidget.photoFile(ctx).delete();
    }

    static SharedPreferences state(Context ctx) {
        return ctx.getSharedPreferences(STATE, Context.MODE_PRIVATE);
    }
}
