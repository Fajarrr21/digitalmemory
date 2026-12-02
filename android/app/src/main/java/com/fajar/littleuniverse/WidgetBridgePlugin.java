package com.fajar.littleuniverse;

import android.Manifest;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * The signed-in web page hands the widget its device token and asks for
 * Sekilas push. The bridge only exists on our own site (server.url; other
 * hosts open in the browser).
 */
@CapacitorPlugin(
    name = "WidgetBridge",
    permissions = @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void setToken(PluginCall call) {
        String token = call.getString("token");
        if (token == null || !token.matches("[A-Za-z0-9_-]{43}")) {
            call.reject("invalid");
            return;
        }
        try {
            WidgetStore.setToken(getContext(), token);
            GlimpseWidget.refreshNow(getContext());
            FcmRegistrar.register(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("store_failed");
        }
    }

    @PluginMethod
    public void clearToken(PluginCall call) {
        WidgetStore.clear(getContext());
        GlimpseWidget.renderAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void hasToken(PluginCall call) {
        JSObject r = new JSObject();
        r.put("value", WidgetStore.token(getContext()) != null);
        call.resolve(r);
    }

    @PluginMethod
    public void refresh(PluginCall call) {
        GlimpseWidget.refreshNow(getContext());
        FcmRegistrar.register(getContext());
        call.resolve();
    }

    private String pushState() {
        if (!FcmRegistrar.available(getContext())) return "unavailable";
        if (Build.VERSION.SDK_INT < 33) return "granted";
        PermissionState s = getPermissionState("notifications");
        if (s == PermissionState.GRANTED) return "granted";
        if (s == PermissionState.DENIED) return "denied";
        return "prompt";
    }

    private void resolveState(PluginCall call) {
        String state = pushState();
        if ("granted".equals(state)) {
            PushService.ensureChannel(getContext());
            FcmRegistrar.register(getContext());
        }
        JSObject r = new JSObject();
        r.put("value", state);
        call.resolve(r);
    }

    @PluginMethod
    public void pushStatus(PluginCall call) {
        JSObject r = new JSObject();
        r.put("value", pushState());
        call.resolve(r);
    }

    @PluginMethod
    public void enablePush(PluginCall call) {
        if ("prompt".equals(pushState())) {
            requestPermissionForAlias("notifications", call, "pushPermsCallback");
            return;
        }
        resolveState(call);
    }

    @PermissionCallback
    private void pushPermsCallback(PluginCall call) {
        resolveState(call);
    }
}
