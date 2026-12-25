"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

/** The small, always-on life of the app: a thin bar while a page loads,
 *  cards that rise as they scroll in, a back-to-top button, a soft cursor
 *  ring and the card spotlight. Everything here stays off for reduced motion
 *  (the bar and the button still work, just without movement). */
export function Alive() {
  const pathname = usePathname();
  // The path a navigation started from; the bar shows until we've left it.
  const [from, setFrom] = useState<string | null>(null);
  const loading = from === pathname;
  // Arrived: forget the start, so coming back to that page later doesn't relight the bar.
  if (from !== null && from !== pathname) setFrom(null);
  const [high, setHigh] = useState(false);

  // Navigation bar: starts on an internal link click, ends when the path changes.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setFrom(location.pathname);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  // Never leave the bar hanging (an error page, a redirect to the same path).
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setFrom(null), 8000);
    return () => clearTimeout(t);
  }, [loading]);

  // Cards below the fold rise in once. Hidden by JS, never by CSS, so a
  // script failure can't leave content invisible.
  useEffect(() => {
    if (calm() || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const el = en.target as HTMLElement;
          // Cards arriving together come in one after another, then hover stays instant.
          const delay = Math.min(i++, 6) * 70;
          el.style.transitionDelay = `${delay}ms`;
          el.classList.add("in");
          setTimeout(() => (el.style.transitionDelay = ""), delay + 650);
          io.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const raf = requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>("main .paper, main .spot, main [data-reveal], main :is(div, li, section, article, a).bg-paper.border").forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight) return;
        el.classList.add("reveal");
        io.observe(el);
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [pathname]);

  // Back to top after a long scroll.
  useEffect(() => {
    const onScroll = () => setHigh(scrollY > 1400);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <div aria-hidden className={`nav-bar${loading ? " on" : ""}`} />
      <button
        type="button"
        aria-label="Kembali ke atas"
        tabIndex={high ? 0 : -1}
        onClick={() => scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" })}
        className={`to-top fixed right-4 bottom-36 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-paper/90 text-accent-ink shadow-[var(--shadow-soft)] backdrop-blur-sm md:right-6 md:bottom-22${high ? " on" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
      <CursorRing />
    </>
  );
}

/** A soft ring that trails the mouse and swells over anything clickable.
 *  The real cursor stays. Mouse devices only, off for reduced motion. */
export function CursorRing() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !fine() || calm()) return;
    let x = -100, y = -100, cx = -100, cy = -100, raf = 0;
    const tick = () => {
      cx += (x - cx) * 0.22;
      cy += (y - cy) * 0.22;
      el.style.transform = `translate(${cx}px, ${cy}px)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      el.classList.add("on");
      el.classList.toggle("big", !!(e.target as Element | null)?.closest?.("a, button, [role=button], label, summary"));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onLeave = () => el.classList.remove("on");
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return (
    <div ref={ref} aria-hidden className="cursor-ring">
      <span />
    </div>
  );
}
