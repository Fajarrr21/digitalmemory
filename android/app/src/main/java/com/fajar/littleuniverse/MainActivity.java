package com.fajar.littleuniverse;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

    static final String OUR_HOST = "digitalmemory-two.vercel.app";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Camera/mic only for our own pages — never for an embedded third-party frame.
        getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                Uri origin = request.getOrigin();
                if (origin == null || !"https".equals(origin.getScheme()) || !OUR_HOST.equals(origin.getHost())) {
                    request.deny();
                    return;
                }
                super.onPermissionRequest(request);
            }
        });
        openFromWidget(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openFromWidget(intent);
    }

    /** A widget tap carries a path on our own site (e.g. /glimpse). Anything else is ignored. */
    private void openFromWidget(Intent intent) {
        String path = intent == null ? null : intent.getStringExtra(GlimpseWidget.EXTRA_OPEN_PATH);
        if (path == null || !path.matches("/[a-z/]*")) return;
        intent.removeExtra(GlimpseWidget.EXTRA_OPEN_PATH);
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl("https://" + OUR_HOST + path));
    }
}
