"use client";

import { useEffect, useRef } from "react";
import { annotate } from "rough-notation";

type Kind = "underline" | "highlight" | "circle" | "box";

/** A hand-drawn mark (underline/highlight/circle) around a few words. */
export function Scribble({
  children,
  type = "underline",
  delay = 400,
}: {
  children: React.ReactNode;
  type?: Kind;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // shortcut: colour is read once on mount, so a live theme switch keeps the old ink until reload.
    const ink = getComputedStyle(document.documentElement)
      .getPropertyValue(type === "highlight" ? "--accent" : "--accent-ink")
      .trim();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mark = annotate(el, {
      type,
      color: type === "highlight" ? `${ink}66` : ink,
      multiline: true,
      animate: !calm,
      animationDuration: 900,
      strokeWidth: type === "highlight" ? 1 : 1.5,
      padding: type === "underline" ? 1 : 3,
    });
    const t = setTimeout(() => mark.show(), calm ? 0 : delay);
    return () => {
      clearTimeout(t);
      mark.remove();
    };
  }, [type, delay]);

  return <span ref={ref}>{children}</span>;
}
