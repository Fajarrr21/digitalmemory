package com.fajar.littleuniverse;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

    private static final String OUR_HOST = "digitalmemory-two.vercel.app";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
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
    }
}
