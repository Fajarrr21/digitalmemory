"use client";

import { useEffect, useRef, useState } from "react";
import { compressImage } from "@/lib/compress";
import { createClient } from "@/lib/supabase/client";
import { extFromMime, MAX_IMAGE_BYTES } from "@/lib/media-config";
import { CAPTION_MAX } from "@/lib/glimpse/logic";
import { heartBurst } from "@/components/ui/heart-burst";
import { Button } from "@/components/ui/button";
import { PaperCard } from "@/components/ui/paper-card";
import { discardGlimpseUpload, sendGlimpse } from "./actions";

/**
 * Pick a photo (camera or gallery — the phone's own camera via `capture`, so
 * the Android app and the browser both work without a live preview), add a
 * tiny caption, send. Upload first; a failed save takes the file back.
 */
export function GlimpseComposer({ spaceId, selfId, partnerName }: { spaceId: string; selfId: string; partnerName: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function pick(f: File | undefined) {
    setMsg(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg({ ok: false, text: "Pilih foto ya." });
    if (f.size > MAX_IMAGE_BYTES) return setMsg({ ok: false, text: "Fotonya terlalu besar (maks 10 MB)." });
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function send() {
    if (!file || busy) return;
    setBusy(true);
    setMsg(null);
    let path: string | null = null;
    try {
      const small = await compressImage(file, { maxSizeMB: 1, maxWidthOrHeight: 1440, useWebWorker: true });
      const mime = small.type || file.type;
      path = `${spaceId}/${selfId}/glimpse/${crypto.randomUUID()}.${extFromMime(mime)}`;
      const { error } = await createClient().storage.from("media").upload(path, small, { contentType: mime, upsert: false });
      if (error) throw error;
    } catch {
      setBusy(false);
      return setMsg({ ok: false, text: "Fotonya gagal diunggah. Coba lagi ya." });
    }
    const res = await sendGlimpse(path, caption);
    setBusy(false);
    if (!res.ok) {
      void discardGlimpseUpload(path);
      return setMsg({ ok: false, text: res.error ?? "Gagal mengirim." });
    }
    setFile(null);
    setPreview(null);
    setCaption("");
    setMsg({ ok: true, text: `Terkirim ke ${partnerName} ♡` });
    heartBurst();
  }

  const input = (ref: React.RefObject<HTMLInputElement | null>, camera: boolean) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      {...(camera ? { capture: "environment" as const } : {})}
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return (
    <PaperCard className="flex flex-col gap-4">
      {input(cameraRef, true)}
      {input(galleryRef, false)}

      {preview ? (
        <div className="mx-auto w-full max-w-xs rotate-[-1.5deg] rounded-sm bg-white p-3 pb-4 shadow-[var(--shadow-lift)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
          <img src={preview} alt="Foto yang akan dikirim" className="aspect-square w-full object-cover" />
          <p className="mt-2 min-h-6 text-center font-hand text-xl text-[#4a2b30]">{caption || " "}</p>
        </div>
      ) : (
        <p className="text-center text-ink-soft">Ambil sekilas harimu buat {partnerName}.</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="soft" onClick={() => cameraRef.current?.click()} disabled={busy}>
          📸 Kamera
        </Button>
        <Button type="button" variant="soft" onClick={() => galleryRef.current?.click()} disabled={busy}>
          🖼️ Galeri
        </Button>
      </div>

      {file ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
            Caption (opsional)
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={CAPTION_MAX}
              placeholder="lagi di sini…"
              className="rounded-xl border border-rule bg-ground px-3 py-2 text-ink"
            />
          </label>
          <Button type="button" onClick={send} disabled={busy}>
            {busy ? "Mengirim…" : `Kirim ke ${partnerName} ♡`}
          </Button>
        </>
      ) : null}

      <p role="status" className={msg?.ok ? "text-sm text-ink-soft" : "text-sm text-accent-ink"}>
        {msg?.text}
      </p>
    </PaperCard>
  );
}
