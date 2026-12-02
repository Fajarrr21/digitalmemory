"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveMemorySide } from "./memory-actions";

/**
 * Dua Sisi Satu Kenangan — your version and theirs. Their side stays hidden
 * (RLS, not just the UI) until you've written yours: no peeking first.
 */
export function MemorySides({
  memoryId,
  mine,
  theirs,
  theyWrote,
  partnerName,
}: {
  memoryId: string;
  mine: string | null;
  theirs: string | null;
  theyWrote: boolean;
  partnerName: string;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(mine ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const hint = mine
    ? theirs
      ? "👀 dua sisi"
      : `👀 versimu sudah ada · menunggu versi ${partnerName}`
    : theyWrote
      ? `🤫 ${partnerName} sudah menulis versinya — tulis punyamu untuk membukanya`
      : "👀 tulis versimu dari momen ini";

  function save() {
    setError(null);
    start(async () => {
      const res = await saveMemorySide(memoryId, text);
      if (res.error) setError(res.error);
      else setEditing(false);
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start text-xs text-accent-ink hover:underline"
      >
        {hint}
      </button>
    );
  }

  return (
    <div className="mt-1 flex flex-col gap-3 rounded-xl border border-rule bg-ground/60 p-3">
      <div>
        <p className="font-mono text-[11px] text-ink-faint">versi kamu</p>
        {mine && !editing ? (
          <>
            <p className="mt-1 whitespace-pre-line text-sm text-ink">{mine}</p>
            <button type="button" onClick={() => setEditing(true)} className="mt-1 text-xs text-ink-faint hover:text-accent-ink">
              ubah
            </button>
          </>
        ) : (
          <div className="mt-1 flex flex-col gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              maxLength={3000}
              aria-label="Versimu dari kenangan ini"
              placeholder="Apa yang kamu ingat? Apa yang kamu rasakan waktu itu?"
              className="rounded-xl border border-rule bg-paper px-3 py-2 text-sm text-ink"
            />
            {error ? <p className="text-xs text-accent-ink">{error}</p> : null}
            <Button type="button" size="sm" onClick={save} disabled={pending || (!text.trim() && !mine)}>
              {pending ? "…" : mine ? "Simpan" : "Simpan & buka versinya"}
            </Button>
          </div>
        )}
      </div>
      <div>
        <p className="font-mono text-[11px] text-ink-faint">versi {partnerName}</p>
        <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">
          {theirs ?? (mine ? (theyWrote ? "…" : "Belum ditulis. Nanti muncul di sini ♡") : "🔒 Tulis versimu dulu.")}
        </p>
      </div>
    </div>
  );
}
