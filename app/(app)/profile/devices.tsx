"use client";

import { useSyncExternalStore, useTransition } from "react";
import {
  forgetWidgetIfThisDevice,
  refreshWidget,
  thisDeviceId,
} from "@/lib/native-widget";
import {
  releaseDevice,
  setDevicePrivate,
  setGlimpsePush,
} from "./device-actions";

const noop = () => () => {};

type Device = {
  id: string;
  label: string | null;
  private_mode: boolean;
  created_at: string;
  last_seen_at: string | null;
};

/** Phones whose home-screen widget is linked: privacy mode + release. */
export function Devices({
  devices,
  pushOn,
}: {
  devices: Device[];
  pushOn: boolean;
}) {
  // Which row is THIS phone (kept in localStorage when it was linked); null on the server.
  const current = useSyncExternalStore(noop, thisDeviceId, () => null);
  const [pending, start] = useTransition();

  return (
    <>
      <label className="flex min-h-11 items-center gap-3 pb-2 text-sm text-ink-soft">
        <input
          type="checkbox"
          className="h-5 w-5 accent-[var(--accent-ink)]"
          defaultChecked={pushOn}
          disabled={pending}
          onChange={(e) => {
            const on = e.target.checked;
            start(() => setGlimpsePush(on));
          }}
        />
        Kabari aku (notifikasi) kalau ada sekilas baru
      </label>
      <ul className="divide-y divide-rule-soft border-t border-rule-soft">
        {devices.map((d) => (
          <li key={d.id} className="flex flex-col gap-2 py-3">
            <p className="text-ink">
              📱 {d.label ?? "Perangkat"}
              {d.id === current ? (
                <span className="text-sm text-ink-soft"> · HP ini</span>
              ) : null}
            </p>
            <label className="flex min-h-11 items-center gap-3 text-sm text-ink-soft">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--accent-ink)]"
                defaultChecked={d.private_mode}
                disabled={pending}
                onChange={(e) => {
                  const on = e.target.checked;
                  start(async () => {
                    await setDevicePrivate(d.id, on);
                    refreshWidget();
                  });
                }}
              />
              Mode privat — foto di widget diburamkan
            </label>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await releaseDevice(d.id);
                  await forgetWidgetIfThisDevice(
                    d.id === current ? d.id : "other",
                  );
                })
              }
              className="min-h-11 self-start text-sm text-danger underline underline-offset-4"
            >
              Lepas perangkat ini
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
