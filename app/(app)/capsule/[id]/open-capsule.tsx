"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { heartBurst } from "@/components/ui/heart-burst";
import { Scribble } from "@/components/ui/scribble";
import { openCapsule } from "../actions";

/**
 * Before: a sealed capsule with "Buka sekarang". After: the contents, with a
 * one-time unsealing on each device (localStorage), so whoever didn't press
 * the button still gets the moment the first time they come in.
 */
export function OpenCapsule({ id, opened, children }: { id: string; opened: boolean; children?: ReactNode }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [unsealing, setUnsealing] = useState(false);
  const key = `capsule:seen:${id}`;

  useEffect(() => {
    if (!opened || reduce) return;
    let fresh = false;
    try {
      fresh = !localStorage.getItem(key);
      localStorage.setItem(key, "1");
    } catch {
      // no storage → no unsealing moment, never an error
    }
    if (!fresh) return;
    const on = setTimeout(() => setUnsealing(true), 0);
    const off = setTimeout(() => {
      setUnsealing(false);
      heartBurst();
    }, 2400);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [opened, key, reduce]);

  if (!opened) {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <motion.p
          aria-hidden
          className="text-7xl"
          animate={reduce ? undefined : { rotate: [0, -4, 4, -2, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.2 }}
        >
          🕰️
        </motion.p>
        <p className="font-display text-2xl text-ink">Harinya sudah tiba. ♡</p>
        <p className="text-sm text-ink-soft">Kalau bisa, buka bareng — telepon dulu, terus tekan bersamaan.</p>
        {error ? <p className="text-sm text-accent-ink">{error}</p> : null}
        <Button
          size="lg"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await openCapsule(id);
              if (res.error) setError(res.error);
              else router.refresh();
            })
          }
        >
          {pending ? "…" : "✨ Buka kapsulnya"}
        </Button>
      </div>
    );
  }

  if (unsealing) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center" aria-live="polite">
        <motion.p
          aria-hidden
          className="text-7xl"
          initial={{ scale: 1, opacity: 1 }}
          animate={{ scale: [1, 1.25, 0.2], opacity: [1, 1, 0], rotate: [0, 0, 20] }}
          transition={{ duration: 1.8 }}
        >
          🕰️
        </motion.p>
        <motion.p
          className="font-display text-2xl text-ink"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          Segelnya terbuka…
        </motion.p>
      </div>
    );
  }

  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <p className="mb-4 font-hand text-2xl text-accent-ink"><Scribble type="highlight" delay={700}>Dari kita yang dulu, untuk kita yang sekarang.</Scribble> ♡</p>
      {children}
    </motion.div>
  );
}
