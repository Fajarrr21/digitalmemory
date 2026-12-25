"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import {
  MotionConfig,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { NAV_ITEMS } from "@/components/nav/nav-items";
import { Scribble } from "@/components/ui/scribble";
import { Spotlight } from "@/components/ui/spotlight";
import { CursorRing } from "@/components/ui/alive";

// Public front door: static on purpose. No names, no photos, no queries.
const icon = (href: string) => NAV_ITEMS.find((n) => n.href === href)!.Icon;

const CORNERS = [
  { Icon: icon("/us"), title: "a letter, every morning", body: "one waits for you each day. some stay sealed until you're ready." },
  { Icon: icon("/diary"), title: "our days, side by side", body: "how today felt, in a number and a few words. read back whenever." },
  { Icon: icon("/album"), title: "the things we keep", body: "photos, voice notes, little stories. nothing gets lost in a chat." },
  { Icon: icon("/calendar"), title: "a small flame", body: "it stays lit on every day we both show up. no pressure, just warmth." },
  { Icon: icon("/soundtrack"), title: "songs with notes", body: "music that means something, each one with a few words about why." },
  { Icon: icon("/us"), title: "little games", body: "a quiz about each other, a dice of questions, a board to race on." },
];

const DAY = [
  { when: "morning", what: "a letter is already there, written the night before." },
  { when: "afternoon", what: "a quick photo pops up on the other phone. no caption needed." },
  { when: "evening", what: "you rate how today felt, and maybe colour a little picture of it." },
  { when: "night", what: "the flame stays lit, because both of you showed up." },
];

const STATEMENT = "not social media. not an app for everyone. just a small, warm home for two people.".split(" ");

const ease = [0.2, 0.7, 0.2, 1] as const;

export function Welcome() {
  const calm = useReducedMotion();

  // Smooth scroll on this page only (never in the app itself).
  useEffect(() => {
    if (calm) return;
    const lenis = new Lenis({ lerp: 0.1 });
    let raf = requestAnimationFrame(function loop(t) {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, [calm]);

  const { scrollYProgress, scrollY } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });
  const [scrolled, setScrolled] = useState(false);
  const [far, setFar] = useState(false);
  useEffect(
    () =>
      scrollY.on("change", (y) => {
        setScrolled(y > 24);
        setFar(y > 1200);
      }),
    [scrollY],
  );

  return (
    <MotionConfig reducedMotion="user">
      <Spotlight />
      <CursorRing />
      <motion.div
        aria-hidden
        style={{ scaleX: progress }}
        className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-accent-ink"
      />

      <header
        className={`fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300 ${
          scrolled ? "border-b border-rule bg-ground/80 backdrop-blur-md" : "border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4 md:px-10">
          <span className="group flex items-center gap-2.5">
            <BrandMark className="h-9 w-9 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105" />
            <span className="font-display text-lg leading-tight font-medium text-ink">our little universe</span>
          </span>
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className={`hidden h-10 items-center rounded-full border border-rule px-4 text-sm text-ink-soft transition hover:border-accent-ink/40 hover:text-accent-ink sm:inline-flex ${
                scrolled ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
              tabIndex={scrolled ? 0 : -1}
            >
              sign in
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative z-10 overflow-x-clip">
        <Hero />
        <Inside />
        <ADay />
        <Statement />
        <TwoKeys />
        <Closing />
      </main>

      <footer className="relative z-10 border-t border-rule px-6 py-6 text-center text-sm text-ink-faint">
        private, invite only. ♡
      </footer>

      <button
        type="button"
        aria-label="back to top"
        tabIndex={far ? 0 : -1}
        onClick={() => scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" })}
        className={`to-top fixed right-5 bottom-5 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-paper/90 text-accent-ink shadow-[var(--shadow-soft)] backdrop-blur-sm${far ? " on" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    </MotionConfig>
  );
}

/* ---------- 1. hero ---------- */

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const envY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  // The envelope leans a little toward the mouse.
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 120, damping: 14 });
  const sry = useSpring(ry, { stiffness: 120, damping: 14 });
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 14);
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 10);
  };

  const words = ["a", "little", "place", "made", "for"];

  return (
    <section
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      className="relative flex min-h-dvh items-center"
    >
      <Starfield />
      <div className="relative mx-auto grid w-full max-w-5xl items-center gap-14 px-6 pt-28 pb-20 md:grid-cols-[1.15fr_1fr] md:px-10">
        <motion.div style={{ y: textY, opacity: fade }}>
          <h1 className="font-display text-5xl leading-[1.05] font-medium tracking-tight text-ink md:text-7xl">
            {words.map((w, i) => (
              <motion.span
                key={w}
                className="mr-[0.25em] inline-block"
                initial={{ opacity: 0, y: 28, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.7, ease, delay: 0.1 + i * 0.08 }}
              >
                {w}
              </motion.span>
            ))}
            <motion.span
              className="inline-block text-accent-ink"
              initial={{ opacity: 0, y: 28, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.7, ease, delay: 0.5 }}
            >
              <Scribble type="underline" delay={1500}>
                two.
              </Scribble>
            </motion.span>
          </h1>
          <motion.p
            className="mt-6 max-w-md text-lg text-ink-soft"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 0.8 }}
          >
            letters, days, and the small things we don&apos;t want to forget. only the two of us have the key.
          </motion.p>
          <motion.div
            className="mt-9 flex flex-wrap items-center gap-5"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 1 }}
          >
            <Magnetic href="/sign-in">come in</Magnetic>
            <span className="font-hand text-xl text-accent-ink">this space knows only you two</span>
          </motion.div>
        </motion.div>

        <motion.div style={{ y: envY }} className="flex justify-center pt-24" aria-hidden>
          <motion.div style={{ rotateX: srx, rotateY: sry, transformPerspective: 800 }}>
            <div className="float-slow">
              <Envelope />
            </div>
          </motion.div>
        </motion.div>
      </div>

      <motion.div
        aria-hidden
        style={{ opacity: fade }}
        className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 font-hand text-lg text-ink-faint"
      >
        keep scrolling
        <span className="scroll-cue block h-10 w-px bg-rule" />
      </motion.div>
    </section>
  );
}

function Envelope() {
  return (
    <div className="envelope">
      <div className="env-back" />
      <div className="env-letter">
        <span className="font-hand text-2xl text-accent-ink">for you ♡</span>
        <span className="mt-3 block h-1.5 w-3/4 rounded-full bg-rule" />
        <span className="mt-2 block h-1.5 w-1/2 rounded-full bg-rule" />
        <span className="mt-2 block h-1.5 w-2/3 rounded-full bg-rule" />
      </div>
      <svg className="env-front" viewBox="0 0 280 180" preserveAspectRatio="none">
        <path
          d="M1 40 L140 116 L279 40 L279 166 Q279 179 266 179 L14 179 Q1 179 1 166 Z"
          fill="var(--blush)"
          stroke="var(--accent-ink)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <svg className="env-flap" viewBox="0 0 280 120" preserveAspectRatio="none">
        <path d="M2 2 L140 112 L278 2 Z" fill="var(--blush)" stroke="var(--accent-ink)" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** A quiet sky behind the hero: faint stars twinkle, and two of them drift
 *  together once and stay. Pauses off-screen; a still sky for reduced motion. */
function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);
  const calm = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0, visible = true, frame = 0;
    let ink = "#9a5560", faint = "#776b64";
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      ink = cs.getPropertyValue("--accent-ink").trim() || ink;
      faint = cs.getPropertyValue("--ink-faint").trim() || faint;
    };
    const stars = Array.from({ length: 80 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.3 + 0.4,
      p: Math.random() * Math.PI * 2,
      s: Math.random() * 0.02 + 0.006,
    }));
    const start = performance.now();
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (now: number) => {
      if (frame++ % 90 === 0) readColors();
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = faint;
      for (const st of stars) {
        if (!calm) st.p += st.s;
        ctx.globalAlpha = 0.15 + 0.35 * (0.5 + 0.5 * Math.sin(st.p));
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // The two: start apart, meet near the envelope, then glow softly.
      const t = calm ? 1 : Math.min(1, (now - start) / 3200);
      const e = 1 - Math.pow(1 - t, 3);
      const cx = w * (w > 768 ? 0.72 : 0.5), cy = h * 0.22;
      const gap = 120 * (1 - e) + 9;
      ctx.fillStyle = ink;
      for (const side of [-1, 1]) {
        const x = cx + side * gap, y = cy + side * 18 * (1 - e);
        ctx.globalAlpha = 0.18 * e;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const loop = (now: number) => {
      draw(now);
      raf = visible && !calm ? requestAnimationFrame(loop) : 0;
    };
    resize();
    readColors();
    raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => {
      resize();
      if (!raf) draw(performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !raf && !calm) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [calm]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}

/** The main button leans toward the mouse a little. */
function Magnetic({ href, children }: { href: string; children: React.ReactNode }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 15 });
  const sy = useSpring(y, { stiffness: 220, damping: 15 });
  return (
    <motion.span
      style={{ x: sx, y: sy }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * 0.3);
        y.set((e.clientY - r.top - r.height / 2) * 0.4);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      className="inline-block"
    >
      <Link
        href={href}
        className="group inline-flex h-13 items-center gap-2 rounded-full bg-accent px-8 text-lg font-medium text-[#4a2b30] shadow-[var(--shadow-soft)] transition hover:brightness-[1.04] active:scale-[0.97]"
      >
        {children}
        <span aria-hidden className="inline-block transition-transform duration-200 group-hover:translate-x-1 group-hover:scale-125">
          ♡
        </span>
      </Link>
    </motion.span>
  );
}

/* ---------- shared reveal ---------- */

function Rise({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.7, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- 2. what lives inside ---------- */

function Inside() {
  return (
    <section aria-labelledby="inside" className="relative border-t border-rule bg-paper/60">
      <div className="mx-auto max-w-5xl px-6 py-24 md:px-10 md:py-32">
        <Rise>
          <h2 id="inside" className="font-hand text-3xl text-accent-ink">
            what lives inside
          </h2>
          <p className="mt-2 max-w-lg font-display text-3xl leading-tight font-medium text-ink text-balance md:text-4xl">
            small corners, each one for something we&apos;d otherwise forget.
          </p>
        </Rise>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORNERS.map(({ Icon, title, body }, i) => (
            <motion.li
              key={title}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -10% 0px" }}
              transition={{ duration: 0.6, ease, delay: (i % 3) * 0.09 }}
            >
              <div className="spot group h-full rounded-2xl border border-rule bg-ground p-6">
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-rule bg-paper text-accent-ink transition-transform duration-300 group-hover:-rotate-8 group-hover:scale-110">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="mt-5 block font-display text-xl font-medium text-ink">{title}</span>
                <span className="mt-1.5 block text-ink-soft">{body}</span>
              </div>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- 3. a day in here: the road draws itself ---------- */

function ADay() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const draw = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  return (
    <section aria-labelledby="a-day" className="mx-auto max-w-3xl px-6 py-24 md:py-32">
      <Rise>
        <h2 id="a-day" className="font-hand text-3xl text-accent-ink">
          a day in here
        </h2>
        <p className="mt-2 font-display text-3xl leading-tight font-medium text-ink text-balance md:text-4xl">
          nothing loud. just a few small moments.
        </p>
      </Rise>
      <div ref={ref} className="relative mt-14 pl-12 md:pl-16">
        <svg aria-hidden className="absolute top-0 left-3 h-full w-6 md:left-5" viewBox="0 0 24 400" preserveAspectRatio="none" fill="none">
          <path d="M12 0 C 2 60, 22 120, 12 200 S 2 340, 12 400" stroke="var(--rule)" strokeWidth="2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
          <motion.path
            d="M12 0 C 2 60, 22 120, 12 200 S 2 340, 12 400"
            stroke="var(--accent-ink)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ pathLength: draw }}
          />
        </svg>
        <ol className="flex flex-col gap-14">
          {DAY.map((d, i) => (
            <Step key={d.when} index={i} progress={draw} {...d} />
          ))}
        </ol>
      </div>
    </section>
  );
}

function Step({ when, what, index, progress }: { when: string; what: string; index: number; progress: MotionValue<number> }) {
  const at = index / DAY.length;
  const lit = useTransform(progress, [at, at + 0.12], [0, 1]);
  const scale = useTransform(lit, [0, 1], [0.6, 1]);
  return (
    <li className="relative">
      <motion.span
        aria-hidden
        style={{ scale, opacity: useTransform(lit, [0, 1], [0.3, 1]) }}
        className="absolute top-1.5 -left-8 h-4 w-4 rounded-full border-2 border-accent-ink bg-blush md:-left-10"
      />
      <Rise>
        <p className="font-mono text-sm text-accent-ink">{when}</p>
        <p className="mt-1 font-display text-2xl leading-snug text-ink">{what}</p>
      </Rise>
    </li>
  );
}

/* ---------- 4. statement: words light up as you read ---------- */

function Statement() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  return (
    <section className="border-y border-rule bg-paper/60">
      <div className="mx-auto max-w-4xl px-6 py-28 md:py-40">
        <p ref={ref} className="font-display text-4xl leading-[1.15] font-medium tracking-tight text-ink md:text-6xl">
          {STATEMENT.map((w, i) => (
            <Word key={i} progress={scrollYProgress} range={[i / STATEMENT.length, (i + 1) / STATEMENT.length]}>
              {w}
            </Word>
          ))}
        </p>
      </div>
    </section>
  );
}

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.18, 1]);
  const warm = children.startsWith("home") || children === "two";
  return (
    <motion.span style={{ opacity }} className={`mr-[0.25em] inline-block${warm ? " text-accent-ink" : ""}`}>
      {children}
    </motion.span>
  );
}

/* ---------- 5. two keys ---------- */

function TwoKeys() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 90%", "center 50%"] });
  const left = useTransform(scrollYProgress, [0, 1], [-90, 0]);
  const right = useTransform(scrollYProgress, [0, 1], [90, 0]);
  const glow = useTransform(scrollYProgress, [0.75, 1], [0, 1]);

  return (
    <section aria-labelledby="two-keys" className="mx-auto max-w-5xl px-6 py-24 md:px-10 md:py-32">
      <div className="grid items-center gap-14 md:grid-cols-2">
        <div ref={ref} aria-hidden className="relative flex h-56 items-center justify-center">
          <motion.span style={{ opacity: glow }} className="absolute h-40 w-40 rounded-full bg-blush blur-2xl" />
          <motion.span style={{ x: left }} className="relative">
            <Key />
          </motion.span>
          <motion.span style={{ x: right }} className="relative -scale-x-100">
            <Key />
          </motion.span>
        </div>
        <Rise>
          <h2 id="two-keys" className="font-hand text-3xl text-accent-ink">
            only two keys
          </h2>
          <p className="mt-2 font-display text-3xl leading-tight font-medium text-ink text-balance md:text-4xl">
            no followers, no feed, no strangers.
          </p>
          <ul className="mt-6 flex flex-col gap-3 text-ink-soft">
            <li>there&apos;s no sign-up button. only two accounts exist.</li>
            <li>photos and voice notes sit in private storage, opened with links that expire.</li>
            <li>some things stay yours until you decide to share them.</li>
          </ul>
        </Rise>
      </div>
    </section>
  );
}

function Key() {
  return (
    <svg viewBox="0 0 80 40" className="h-14 w-28" fill="none" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="16" cy="20" r="11" fill="var(--blush)" />
      <path d="M16 15.5c-1.6-2.4-5.2-1-4.4 1.6.6 2 4.4 4.4 4.4 4.4s3.8-2.4 4.4-4.4c.8-2.6-2.8-4-4.4-1.6Z" fill="var(--accent)" />
      <path d="M27 20h42M60 20v8M52 20v6" />
    </svg>
  );
}

/* ---------- 6. closing ---------- */

function Closing() {
  return (
    <section className="relative overflow-hidden border-t border-rule">
      <Hearts />
      <div className="relative mx-auto max-w-2xl px-6 py-28 text-center md:py-36">
        <Rise>
          <p className="font-hand text-3xl text-accent-ink">the door is right here</p>
          <p className="mt-3 font-display text-4xl leading-tight font-medium text-ink text-balance md:text-5xl">
            come in whenever you want.
          </p>
          <div className="mt-10 flex justify-center">
            <Magnetic href="/sign-in">come in</Magnetic>
          </div>
        </Rise>
      </div>
    </section>
  );
}

/** A few hearts that drift up behind the closing line. */
function Hearts() {
  const calm = useReducedMotion();
  const hearts = [
    { left: "8%", size: 18, delay: 0, dur: 11 },
    { left: "22%", size: 12, delay: 3, dur: 9 },
    { left: "38%", size: 22, delay: 6, dur: 13 },
    { left: "61%", size: 14, delay: 1.5, dur: 10 },
    { left: "77%", size: 20, delay: 4.5, dur: 12 },
    { left: "90%", size: 12, delay: 7, dur: 9 },
  ];
  if (calm) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {hearts.map((h, i) => (
        <span
          key={i}
          className="drift absolute bottom-0 text-accent"
          style={{ left: h.left, fontSize: h.size, animationDelay: `${h.delay}s`, animationDuration: `${h.dur}s` }}
        >
          ♥
        </span>
      ))}
    </div>
  );
}
