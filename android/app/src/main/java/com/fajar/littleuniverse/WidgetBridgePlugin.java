package com.fajar.littleuniverse;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The signed-in web page hands the widget its device token. The bridge only
 * exists on our own site (server.url; other hosts open in the browser).
 */
@CapacitorPlugin(name = "WidgetBridge")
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
        call.resolve();
    }
}
