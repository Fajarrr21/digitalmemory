"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { NAV_ITEMS } from "./nav-items";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SideRail({ appName, usLabel }: { appName?: string; usLabel?: string } = {}) {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
    <nav
      aria-label="Primary"
      className="sticky top-0 isolate hidden h-dvh w-56 flex-none flex-col gap-1 border-r border-rule px-4 py-8 md:flex"
    >
      <Link href="/" className="group mb-8 flex items-center gap-2.5 px-3">
        <BrandMark className="h-9 w-9 flex-none transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105" />
        <span className="block font-display text-lg font-medium leading-tight text-ink">
          {appName ?? (
            <>
              our little
              <br />
              universe
            </>
          )}
        </span>
      </Link>

      {NAV_ITEMS.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors",
              active ? "text-accent-ink" : "text-ink-soft hover:bg-paper hover:text-ink",
            )}
          >
            {active ? (
              <motion.span
                layoutId="rail-active"
                aria-hidden
                className="absolute inset-0 -z-10 rounded-xl bg-blush/40"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            ) : null}
            <Icon
              className={cn(
                "h-5 w-5 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110",
                active && "fill-accent/40",
              )}
            />
            {href === "/us" && usLabel ? usLabel : label}
          </Link>
        );
      })}
    </nav>
    </MotionConfig>
  );
}
