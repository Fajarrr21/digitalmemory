"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { isCinematic, noteFor, type NotePage } from "@/lib/takeover/logic";
import { HandNote } from "./pieces";

/** Intro (keeper, once per device per takeover) + the author's note for this page. */
export function TakeoverLayer({
  id,
  notes,
  closing,
  intro,
}: {
  id: string;
  notes: Partial<Record<NotePage, string>>;
  closing: string | null;
  intro: boolean;
}) {
  const pathname = usePathname();
  const calm = useReducedMotion();
  const [step, setStep] = useState<0 | 1 | null>(null);
  const [closingSeen, setClosingSeen] = useState(true);
  const quiet = isCinematic(pathname);

  useEffect(() => {
    if (quiet) return;
    const introKey = `takeover:intro:${id}`;
    if (intro && !localStorage.getItem(introKey)) {
      localStorage.setItem(introKey, "1");
      setStep(0);
    }
    if (closing) setClosingSeen(!!localStorage.getItem(`takeover:closing:${id}`));
  }, [id, intro, closing, quiet]);

  useEffect(() => {
    if (step === null) return;
    const t = setTimeout(() => setStep(step === 0 ? 1 : null), step === 0 ? 1600 : 1900);
    return () => clearTimeout(t);
  }, [step]);

  if (quiet) return null;
  const note = noteFor(pathname, notes);
  const showClosing = !!closing && !closingSeen && pathname !== "/";

  return (
    <>
      {note || showClosing ? (
        <div className="mb-6 flex flex-col gap-4">
          {note ? <HandNote>{note}</HandNote> : null}
          {showClosing ? (
            <HandNote className="rotate-1">
              {closing}
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(`takeover:closing:${id}`, "1");
                  setClosingSeen(true);
                }}
                className="ml-2 inline-flex min-h-11 items-center align-middle font-sans text-sm text-ink-faint hover:text-accent-ink"
              >
                oke ♡
              </button>
            </HandNote>
          ) : null}
        </div>
      ) : null}

      <AnimatePresence>
        {step !== null ? (
          <motion.div
            key="intro"
            role="dialog"
            aria-modal="true"
            aria-label="Hari ini punya kamu"
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-ground px-8 text-center"
            initial={{ opacity: 1 }}
            exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: { duration: 0.8 } }}
            onClick={() => setStep(null)}
          >
            <AnimatePresence mode="wait">
              <motion.p
                key={step}
                initial={calm ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={calm ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.6 }}
                className={
                  step === 0
                    ? "font-hand text-3xl text-ink-soft"
                    : "font-display text-4xl font-medium text-accent-ink text-balance"
                }
              >
                {step === 0 ? "psst… hari ini bukan hari biasa." : "hari ini punya kamu. ♡"}
              </motion.p>
            </AnimatePresence>
            <button
              type="button"
              onClick={() => setStep(null)}
              className="absolute right-4 bottom-8 inline-flex min-h-11 items-center px-4 text-sm text-ink-faint hover:text-ink-soft"
            >
              lewati
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
