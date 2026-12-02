"use client";

import { useActionState, useState } from "react";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { extFromMime, MAX_AUDIO_BYTES, MAX_IMAGE_BYTES } from "@/lib/media-config";
import { Button } from "@/components/ui/button";
import { PaperCard } from "@/components/ui/paper-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { VoiceRecorder, type VoiceState } from "@/components/media/voice-recorder";
import { addCapsuleItem, discardCapsuleUpload, type CapsuleState } from "../actions";

const field = "rounded-xl border border-rule bg-ground px-3 py-2 text-ink";

export function AddItem({ capsuleId, spaceId, selfId }: { capsuleId: string; spaceId: string; selfId: string }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [voice, setVoice] = useState<VoiceState>({ kind: "unchanged" });
  const [round, setRound] = useState(0); // remounts the form after a save

  // Files go up first (compressed), then the row; a failed save takes them back.
  const [state, action, pending] = useActionState<CapsuleState, FormData>(async (_prev, fd) => {
    const supabase = createClient();
    const uploaded: string[] = [];
    const put = async (blob: Blob, mime: string) => {
      const path = `${spaceId}/${selfId}/capsule/${crypto.randomUUID()}.${extFromMime(mime)}`;
      const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: mime, upsert: false });
      if (error) throw error;
      uploaded.push(path);
      return path;
    };
    try {
      if (photo) {
        if (photo.size > MAX_IMAGE_BYTES) return { error: "Fotonya terlalu besar (maks 10 MB)." };
        const small = await imageCompression(photo, { maxSizeMB: 1.5, maxWidthOrHeight: 1920, useWebWorker: true });
        fd.set("photo", await put(small, small.type || photo.type));
      }
      if (voice.kind === "new") {
        if (voice.blob.size > MAX_AUDIO_BYTES) return { error: "Rekamannya terlalu besar." };
        fd.set("audio", await put(voice.blob, voice.mime));
        fd.set("audio_seconds", String(voice.durationSec));
      }
    } catch {
      uploaded.forEach((u) => void discardCapsuleUpload(u));
      return { error: "Fotonya/suaranya gagal diunggah. Coba lagi ya." };
    }
    const res = await addCapsuleItem(fd);
    if (!res.ok) uploaded.forEach((u) => void discardCapsuleUpload(u));
    else {
      setPhoto(null);
      setVoice({ kind: "unchanged" });
      setRound((r) => r + 1);
    }
    return res;
  }, {});

  return (
    <PaperCard>
      <Eyebrow>masukkan sesuatu</Eyebrow>
      <form key={round} action={action} className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="capsule_id" value={capsuleId} />
        <fieldset className="flex gap-4 text-sm text-ink-soft">
          <legend className="sr-only">Jenis</legend>
          <label className="flex items-center gap-1.5">
            <input type="radio" name="kind" value="note" defaultChecked /> 💌 Catatan
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" name="kind" value="wish" /> 🌠 Harapan untuk nanti
          </label>
        </fieldset>
        <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
          Tulisan
          <textarea
            name="body"
            rows={5}
            maxLength={3000}
            placeholder="Untuk kita di hari itu…"
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
          Foto (opsional)
          <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <div className="flex flex-col gap-1.5 text-sm text-ink-soft">
          Suara (opsional)
          <VoiceRecorder onChange={setVoice} disabled={pending} />
        </div>
        {state.error ? <p className="text-sm text-accent-ink">{state.error}</p> : null}
        {state.ok ? <p className="text-sm text-ink-soft">Masuk ke kapsul ✓ disegel sampai harinya ♡</p> : null}
        <Button type="submit" disabled={pending}>
          {pending ? "…" : "🔒 Masukkan ke kapsul"}
        </Button>
      </form>
    </PaperCard>
  );
}
