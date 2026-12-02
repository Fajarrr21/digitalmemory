"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Flame } from "@/components/flame/flame";
import { markGlimpseSeen } from "@/app/(app)/glimpse/actions";
import { refreshWidget } from "@/lib/native-widget";

/**
 * Sekilas: a new photo from your partner pops up full screen ONCE, as a
 * polaroid, with our flame underneath. Closing it (or replying) marks it —
 * and anything older that was waiting — as seen, so it never shows twice.
 */
export function GlimpseArrival({
  id,
  url,
  caption,
  fromName,
  time,
  streak,
}: {
  id: string;
  url: string;
  caption: string | null;
  fromName: string;
  time: string;
  streak: number;
}) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(true);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close() {
    setOpen(false);
    void markGlimpseSeen(id).then(refreshWidget);
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          role="dialog"
          aria-modal="true"
          aria-label={`Foto sekilas dari ${fromName}`}
        >
          <div className="absolute inset-0 backdrop-blur-sm" style={{ background: "rgba(24, 13, 16, 0.84)" }} onClick={close} />

          <div className="relative flex w-full max-w-sm flex-col items-center">
            <p className="font-hand text-2xl" style={{ color: "#f3d6d0" }}>
              sekilas dari {fromName} ♡
            </p>

            <motion.figure
              className="mt-3 w-full rounded-sm bg-white p-3 pb-4 shadow-2xl"
              initial={reduce ? false : { opacity: 0, y: 40, rotate: -8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, rotate: -2, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, y: 20 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
              <img src={url} alt={caption ?? `Foto dari ${fromName}`} className="aspect-square w-full object-cover" />
              <figcaption className="mt-2 text-center">
                {caption ? <span className="block font-hand text-2xl leading-tight text-[#4a2b30]">{caption}</span> : null}
                <span className="font-mono text-[11px] text-[#776b64]">{time}</span>
              </figcaption>
            </motion.figure>

            {streak > 0 ? (
              <div className="mt-4 flex items-center gap-2" style={{ color: "#fdf3e3" }}>
                <Flame streak={streak} size={44} />
                <span className="font-display text-lg">{streak} hari bareng 🔥</span>
              </div>
            ) : null}

            <div className="mt-5 flex gap-3">
              <Link
                href="/glimpse"
                onClick={close}
                className="inline-flex h-11 items-center rounded-full bg-[#f3c6c9] px-5 text-[15px] font-medium text-[#4a2b30]"
              >
                Balas sekilas
              </Link>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                className="inline-flex h-11 items-center rounded-full border border-[#5a3a35] px-5 text-[15px] text-[#f3d6d0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3c6c9]"
              >
                Simpan di hati ♡
              </button>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
