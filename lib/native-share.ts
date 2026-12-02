import { Capacitor } from "@capacitor/core";

/** True only inside the Android app shell — browsers keep their own share/download paths. */
export const isNativeApp = () => Capacitor.isNativePlatform();

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/**
 * The WebView has no navigator.share and no blob downloads, so in the app an
 * image goes to the Android share sheet (IG Story, WA Status, Save to Drive/
 * Photos…). Used for both "share" and "download" buttons there.
 */
export async function nativeShareFile(blob: Blob, filename: string, title: string): Promise<"shared" | "cancelled"> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor/share"),
  ]);
  const { uri } = await Filesystem.writeFile({ path: filename, data: await toBase64(blob), directory: Directory.Cache });
  try {
    await Share.share({ title, files: [uri] });
    return "shared";
  } catch {
    return "cancelled"; // the user closed the sheet
  }
}
