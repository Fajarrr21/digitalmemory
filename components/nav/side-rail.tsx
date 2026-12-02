"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./nav-items";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SideRail({ appName, usLabel }: { appName?: string; usLabel?: string } = {}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="sticky top-0 hidden h-dvh w-56 flex-none flex-col gap-1 border-r border-rule px-4 py-8 md:flex"
    >
      <Link href="/" className="mb-8 flex items-center gap-2.5 px-3">
        <BrandMark className="h-9 w-9 flex-none" />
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
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors",
              active
                ? "bg-blush/40 text-accent-ink"
                : "text-ink-soft hover:bg-paper hover:text-ink",
            )}
          >
            <Icon className={cn("h-5 w-5", active && "fill-accent/40")} />
            {href === "/us" && usLabel ? usLabel : label}
          </Link>
        );
      })}
    </nav>
  );
}
