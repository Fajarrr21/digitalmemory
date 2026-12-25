"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { NAV_ITEMS } from "./nav-items";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function BottomNav({ usLabel }: { usLabel?: string } = {}) {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-paper/90 backdrop-blur-sm md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around">
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative isolate flex flex-col items-center gap-1 py-2.5 text-[11px] transition-colors",
                  active ? "text-accent-ink" : "text-ink-faint hover:text-ink-soft",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="bottom-active"
                    aria-hidden
                    className="absolute top-1.5 left-1/2 -z-10 h-8 w-12 -translate-x-1/2 rounded-full bg-blush/50"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                ) : null}
                <Icon
                  className={cn(
                    "h-6 w-6 transition-transform duration-300",
                    active && "-translate-y-0.5 scale-110 fill-accent/40",
                  )}
                />
                {href === "/us" && usLabel ? usLabel : label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    </MotionConfig>
  );
}
