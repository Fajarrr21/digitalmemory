"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { MemoryThumb, type ThumbMedia } from "../memory-thumb";

/** Fixed-ratio photo grid; tap opens a full-screen lightbox (Esc, ←/→). */
export function MemoryPhotos({ media, title }: { media: ThumbMedia[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const calm = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const n = media.length;

  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + n) % n)), [n]);

  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, step]);

  const cur = open === null ? null : media[open];

  return (
    <>
      <div className={cn("grid gap-2", n === 1 ? "grid-cols-1" : n === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
        {media.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setOpen(i)}
            aria-label={`Lihat ${m.type === "video" ? "video" : "foto"} ${i + 1} dari ${n}`}
            className={cn(
              "overflow-hidden rounded-2xl border border-rule",
              n === 1 ? "aspect-[4/3]" : "aspect-square",
              n === 3 && i === 0 && "col-span-2 aspect-[2/1] sm:col-span-1 sm:aspect-square",
            )}
          >
            <MemoryThumb m={m} className="transition duration-500 hover:scale-[1.03]" />
          </button>
        ))}
      </div>

      <AnimatePresence>
        {cur ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
            initial={calm ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={calm ? undefined : { opacity: 0 }}
            onClick={() => setOpen(null)}
          >
            <div className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
              {cur.url ? (
                cur.type === "video" ? (
                  <video src={cur.url} controls autoPlay playsInline className="max-h-[85dvh] max-w-full rounded-lg" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cur.url} alt={cur.alt ?? ""} className="max-h-[85dvh] max-w-full rounded-lg object-contain" />
                )
              ) : null}
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(null)}
              aria-label="Tutup"
              className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              ✕
            </button>
            {n > 1 ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    step(-1);
                  }}
                  aria-label="Sebelumnya"
                  className="absolute left-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    step(1);
                  }}
                  aria-label="Berikutnya"
                  className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  →
                </button>
                <p className="absolute bottom-4 font-mono text-xs text-white/70">
                  {(open ?? 0) + 1} / {n}
                </p>
              </>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
