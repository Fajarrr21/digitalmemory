"use client";

import { useEffect, useState } from "react";
import { enablePush, pushStatus, type PushState } from "@/lib/native-widget";
import { Button } from "@/components/ui/button";
import { PaperCard } from "@/components/ui/paper-card";

const LATER = "push:later";

/** In the Android app only: a gentle ask before Android's own permission dialog. */
export function PushPrompt({ partnerName }: { partnerName: string }) {
  const [state, setState] = useState<PushState | null>(null);

  useEffect(() => {
    if (localStorage.getItem(LATER)) return;
    void pushStatus().then(setState);
  }, []);

  if (state !== "prompt") return null;
  return (
    <PaperCard className="flex flex-col gap-3">
      <p className="text-ink">Mau dikabari waktu {partnerName} kirim sekilas? Fotonya langsung muncul di notifikasi dan widget.</p>
      <div className="flex gap-3">
        <Button type="button" size="sm" onClick={() => void enablePush().then(setState)}>
          Boleh ♡
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            localStorage.setItem(LATER, "1");
            setState(null);
          }}
        >
          Nanti saja
        </Button>
      </div>
    </PaperCard>
  );
}
