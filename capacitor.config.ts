import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Android shell that loads the live site — every Vercel deploy ships to the app
 * automatically. `cap-www/` is only the offline fallback page.
 * Only our own host navigates inside the WebView; any other link (Spotify,
 * WhatsApp, YouTube…) is handed to the OS by Capacitor. Embeds in iframes are
 * unaffected.
 */
const config: CapacitorConfig = {
  appId: "com.fajar.littleuniverse",
  appName: "our little universe",
  webDir: "cap-www",
  server: {
    url: "https://digitalmemory-two.vercel.app",
    errorPath: "index.html",
  },
  android: {
    backgroundColor: "#fff8ef",
    allowMixedContent: false,
  },
};

export default config;
