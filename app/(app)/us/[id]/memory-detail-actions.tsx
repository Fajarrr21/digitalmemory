"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ACCEPT_ATTR, MAX_FILES_PER_ACTIVITY, validateFile } from "@/lib/media-config";
import { deleteMemory, removeMemoryMedia, setFeaturedMemory, updateMemory } from "../memory-actions";
import { MemoryThumb, type ThumbMedia } from "../memory-thumb";
import { uploadMemoryMedia, type PickedMedia } from "../upload-media";

type Memory = {
  id: string;
  title: string;
  description: string | null;
  memory_date: string | null;
  is_featured: boolean;
  media: ThumbMedia[];
};

const iconBtn =
  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-rule bg-paper px-3 text-sm text-ink-soft transition hover:border-accent-ink/40 hover:text-accent-ink disabled:opacity-50";

/** ☆ feature · ✏️ edit · hapus — the memory's own small toolbar. */
export function MemoryDetailActions({ memory, spaceId, userId }: { memory: Memory; spaceId: string; userId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);

  function toggleFeatured() {
    start(async () => {
      await setFeaturedMemory(memory.is_featured ? null : memory.id);
      router.refresh();
    });
  }

  function remove() {
    start(async () => {
      const res = await deleteMemory(memory.id);
      if (res.ok) router.push("/us");
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleFeatured}
        disabled={pending}
        aria-pressed={memory.is_featured}
        aria-label={memory.is_featured ? "Lepas dari kenangan pilihan" : "Jadikan kenangan pilihan"}
        title={memory.is_featured ? "Lepas dari kenangan pilihan" : "Jadikan kenangan pilihan"}
        className={iconBtn}
      >
        <span aria-hidden className={memory.is_featured ? "text-accent-ink" : ""}>
          {memory.is_featured ? "★" : "☆"}
        </span>
      </button>
      <button type="button" onClick={() => setEditing(true)} className={iconBtn}>
        ✏️ <span>Edit</span>
      </button>
      {confirming ? (
        <span className="flex items-center gap-1 text-sm">
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="inline-flex min-h-11 items-center rounded-full bg-note-bg px-3 text-note-ink"
          >
            {pending ? "menghapus…" : "hapus"}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="inline-flex min-h-11 items-center px-2 text-ink-faint">
            batal
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} aria-label="Hapus kenangan" className={iconBtn}>
          ⋯
        </button>
      )}

      {editing ? (
        <MemoryEditor
          memory={memory}
          spaceId={spaceId}
          userId={userId}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

const fieldClass =
  "w-full rounded-xl border border-rule bg-ground px-3.5 py-2.5 text-ink placeholder:text-ink-faint outline-none transition focus:border-accent-ink/50";

function MemoryEditor({
  memory,
  spaceId,
  userId,
  onClose,
  onSaved,
}: {
  memory: Memory;
  spaceId: string;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(memory.title);
  const [description, setDescription] = useState(memory.description ?? "");
  const [date, setDate] = useState(memory.memory_date ?? "");
  const [existing, setExisting] = useState(memory.media);
  const [items, setItems] = useState<PickedMedia[]>([]);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const room = MAX_FILES_PER_ACTIVITY - existing.length - items.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !working && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, working]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError(null);
    const next: PickedMedia[] = [];
    for (const file of Array.from(list)) {
      if (next.length >= room) break;
      const v = validateFile(file);
      if (!v.ok) {
        setError(v.error ?? "Ada berkas yang tidak didukung.");
        continue;
      }
      next.push({ id: crypto.randomUUID(), file, kind: v.kind!, previewUrl: URL.createObjectURL(file) });
    }
    if (next.length) setItems((p) => [...p, ...next]);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function dropExisting(id: string) {
    setError(null);
    setWorking(true);
    const res = await removeMemoryMedia(id);
    setWorking(false);
    if (!res.ok) return setError("Gagal menghapus foto. Coba lagi ya.");
    setExisting((p) => p.filter((m) => m.id !== id));
    router.refresh();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Kasih judul dulu ya.");
    setWorking(true);
    setError(null);
    try {
      const metas = await uploadMemoryMedia(items, spaceId, userId, (done) =>
        setProgress(`mengunggah ${done}/${items.length}`),
      );
      const res = await updateMemory({
        id: memory.id,
        title: title.trim(),
        description: description.trim() || undefined,
        memory_date: date || "",
        media: metas,
      });
      if (res.error) {
        setError(res.error);
        setWorking(false);
        return;
      }
      items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
      onSaved();
    } catch {
      setError("Ada media yang gagal diunggah. Coba lagi ya. ♡");
      setWorking(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-memory"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-6"
      onClick={() => !working && onClose()}
    >
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-t-3xl border border-rule bg-paper p-5 sm:rounded-3xl"
      >
        <h2 id="edit-memory" className="font-display text-xl font-medium text-ink">
          Edit kenangan
        </h2>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="e-title" className="text-sm text-ink-soft">Judul</label>
          <input id="e-title" value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} maxLength={160} required autoFocus />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="e-desc" className="text-sm text-ink-soft">Ceritanya</label>
          <textarea id="e-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={5} className={`${fieldClass} resize-y leading-relaxed`} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="e-date" className="text-sm text-ink-soft">Tanggal <span className="text-ink-faint">(opsional)</span></label>
          <input id="e-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm text-ink-soft">
            Foto / video <span className="text-ink-faint">(maks {MAX_FILES_PER_ACTIVITY})</span>
          </span>
          {existing.length + items.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {existing.map((m) => (
                <div key={m.id} className="relative aspect-square overflow-hidden rounded-lg border border-rule">
                  <MemoryThumb m={m} />
                  <button type="button" onClick={() => dropExisting(m.id)} disabled={working} aria-label="Hapus foto ini" className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white">
                    ✕
                  </button>
                </div>
              ))}
              {items.map((it) => (
                <div key={it.id} className="relative aspect-square overflow-hidden rounded-lg border border-dashed border-accent-ink/50">
                  {it.kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.previewUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <video src={it.previewUrl} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(it.previewUrl);
                      setItems((p) => p.filter((x) => x.id !== it.id));
                    }}
                    aria-label="Batal tambah"
                    className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <input ref={fileInput} type="file" accept={ACCEPT_ATTR} multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
          {room > 0 ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => fileInput.current?.click()} className="self-start">
              + Tambah foto / video
            </Button>
          ) : null}
        </div>

        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        {working && progress ? <p className="text-sm text-accent-ink">Menyimpan… {progress}</p> : null}

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={working}>{working ? "Menyimpan…" : "Simpan perubahan"}</Button>
          <button type="button" onClick={onClose} disabled={working} className="inline-flex min-h-11 items-center px-2 text-sm text-ink-faint hover:text-ink-soft">
            Batal
          </button>
        </div>
      </form>
    </div>
  );
}
