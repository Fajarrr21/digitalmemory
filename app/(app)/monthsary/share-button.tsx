"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { shareMonthsaryCard } from "./share-card";

export function MonthsaryShareButton(props: Parameters<typeof shareMonthsaryCard>[0]) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function share() {
    setBusy(true);
    setNote(null);
    try {
      if ((await shareMonthsaryCard(props)) === "downloaded") setNote("Tersimpan ✓ tinggal upload ♡");
    } catch {
      setNote("Gagal menyiapkan kartunya.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <Button type="button" variant="soft" onClick={share} disabled={busy}>
        {busy ? "…" : "📤 Bagikan ke story"}
      </Button>
      {note ? <p className="text-xs text-ink-faint">{note}</p> : null}
    </div>
  );
}
