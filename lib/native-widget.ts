import { Capacitor, registerPlugin } from "@capacitor/core";

/** The tiny native plugin in the Android shell (WidgetBridgePlugin.java). */
type WidgetBridge = {
  setToken(o: { token: string }): Promise<void>;
  clearToken(): Promise<void>;
  hasToken(): Promise<{ value: boolean }>;
  refresh(): Promise<void>;
  pushStatus(): Promise<{ value: "granted" | "denied" | "prompt" | "unavailable" }>;
  enablePush(): Promise<{ value: "granted" | "denied" | "prompt" | "unavailable" }>;
};

const bridge = registerPlugin<WidgetBridge>("WidgetBridge");
const DEVICE_KEY = "widget:device";

/** Only inside the Android app, and only once its shell has the plugin (older APKs don't). */
const available = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("WidgetBridge");

/** Make sure this phone's widget has a device token; mint one if it lost it. */
export async function linkWidget(): Promise<void> {
  if (!available()) return;
  try {
    if ((await bridge.hasToken()).value) return void bridge.refresh();
    const res = await fetch("/api/device", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: "Android" }),
    });
    if (!res.ok) return;
    const { token, id } = (await res.json()) as { token: string; id: string };
    await bridge.setToken({ token });
    localStorage.setItem(DEVICE_KEY, id);
  } catch {
    // best-effort: the widget just keeps its empty state
  }
}

/** Ask the widget to re-read now (e.g. right after a photo was seen). */
export function refreshWidget(): void {
  if (available()) void bridge.refresh().catch(() => {});
}

/** If this phone is the device being released, forget its token too. */
export async function forgetWidgetIfThisDevice(deviceId: string | null): Promise<void> {
  if (!available()) return;
  if (deviceId && localStorage.getItem(DEVICE_KEY) !== deviceId) return;
  localStorage.removeItem(DEVICE_KEY);
  await bridge.clearToken().catch(() => {});
}

export const thisDeviceId = () => (typeof localStorage === "undefined" ? null : localStorage.getItem(DEVICE_KEY));

export type PushState = "granted" | "denied" | "prompt" | "unavailable";

/** Notification permission for Sekilas pushes (older APKs → "unavailable"). */
export async function pushStatus(): Promise<PushState> {
  if (!available()) return "unavailable";
  try {
    return (await bridge.pushStatus()).value;
  } catch {
    return "unavailable";
  }
}

/** Ask (politely, after a tap) for notification permission and register this phone. */
export async function enablePush(): Promise<PushState> {
  if (!available()) return "unavailable";
  try {
    return (await bridge.enablePush()).value;
  } catch {
    return "unavailable";
  }
}
