"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TakeoverPreview } from "@/components/takeover/preview";
import {
  ACCENT_KEYS,
  NOTE_PAGES,
  NOTE_PAGE_LABEL,
  PRESETS,
  type AccentKey,
  type NotePage,
} from "@/lib/takeover/logic";
import { deleteTakeover, saveTakeover } from "./actions";

const field =
  "w-full rounded-xl border border-rule bg-ground px-3.5 py-2.5 text-ink placeholder:text-ink-faint outline-none transition focus:border-accent-ink/50";

export type EditorValues = {
  day: string;
  app_name: string;
  accent: AccentKey;
  greeting: string;
  notes: Partial<Record<NotePage, string>>;
  closing: string;
};

export function TakeoverEditor({
  id,
  initial,
  minDay,
  keeperName,
  avatarUrl,
}: {
  id?: string;
  initial: EditorValues;
  minDay: string;
  keeperName: string;
  avatarUrl: string | null;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const set = <K extends keyof EditorValues>(k: K, val: EditorValues[K]) => setV((p) => ({ ...p, [k]: val }));
  const filled = NOTE_PAGES.filter((p) => v.notes[p]?.trim()).length;

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await saveTakeover(v, id);
      if (res.error) setError(res.error);
      else router.push("/takeover");
    });
  }

  function remove() {
    if (!id) return;
    start(async () => {
      const res = await deleteTakeover(id);
      if (res.error) setError(res.error);
      else router.push("/takeover");
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,390px)]">
      <form onSubmit={save} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-day" className="text-sm text-ink-soft">Tanggal (waktu {keeperName})</label>
          <input id="t-day" type="date" min={minDay} value={v.day} onChange={(e) => set("day", e.target.value)} className={field} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-name" className="text-sm text-ink-soft">Nama app hari itu</label>
          <input id="t-name" value={v.app_name} onChange={(e) => set("app_name", e.target.value)} maxLength={40} className={field} required />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm text-ink-soft">Warna</legend>
          <div className="flex flex-wrap gap-2">
            {ACCENT_KEYS.map((k) => (
              <label
                key={k}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm transition ${
                  v.accent === k ? "border-accent-ink text-ink" : "border-rule text-ink-soft"
                }`}
              >
                <input type="radio" name="accent" value={k} checked={v.accent === k} onChange={() => set("accent", k)} className="sr-only" />
                <span aria-hidden className="h-4 w-4 rounded-full" style={{ background: PRESETS[k].light.accent }} />
                {PRESETS[k].label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-greet" className="text-sm text-ink-soft">Sapaan di Home</label>
          <textarea id="t-greet" value={v.greeting} onChange={(e) => set("greeting", e.target.value)} rows={4} maxLength={600} className={`${field} resize-y leading-relaxed`} required />
        </div>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1.5 text-sm text-ink-soft">
            Catatan kecil per halaman <span className="text-ink-faint">(opsional, maks 4 — terisi {filled})</span>
          </legend>
          {NOTE_PAGES.map((p) => (
            <div key={p} className="flex flex-col gap-1">
              <label htmlFor={`t-note-${p}`} className="font-mono text-xs text-ink-faint">{NOTE_PAGE_LABEL[p]}</label>
              <textarea
                id={`t-note-${p}`}
                value={v.notes[p] ?? ""}
                onChange={(e) => set("notes", { ...v.notes, [p]: e.target.value })}
                rows={2}
                maxLength={280}
                disabled={filled >= 4 && !v.notes[p]?.trim()}
                className={`${field} resize-y disabled:opacity-50`}
              />
            </div>
          ))}
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-close" className="text-sm text-ink-soft">
            Penutup <span className="text-ink-faint">(muncul setelah jam 20.00 waktunya)</span>
          </label>
          <input id="t-close" value={v.closing} onChange={(e) => set("closing", e.target.value)} maxLength={200} className={field} />
        </div>

        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</Button>
          {id ? (
            confirming ? (
              <span className="flex items-center gap-1 text-sm">
                <button type="button" onClick={remove} disabled={pending} className="inline-flex min-h-11 items-center rounded-full bg-note-bg px-4 text-note-ink">
                  hapus
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="inline-flex min-h-11 items-center px-2 text-ink-faint">
                  batal
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="inline-flex min-h-11 items-center px-2 text-sm text-ink-faint hover:text-danger">
                Hapus
              </button>
            )
          ) : null}
        </div>
      </form>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-3 text-center font-hand text-xl text-accent-ink">yang dia lihat</p>
        <TakeoverPreview
          appName={v.app_name}
          accent={v.accent}
          greeting={v.greeting}
          notes={v.notes}
          closing={v.closing || null}
          name={keeperName}
          avatarUrl={avatarUrl}
        />
      </div>
    </div>
  );
}
