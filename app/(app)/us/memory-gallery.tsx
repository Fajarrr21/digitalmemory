"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cardShape, filterSort } from "@/lib/us/logic";
import { cn } from "@/lib/utils";
import { MemoryThumb, type ThumbMedia } from "./memory-thumb";

export type GalleryItem = {
  id: string;
  title: string;
  description: string | null;
  memory_date: string | null;
  dateLabel: string | null;
  media: ThumbMedia[];
  sides: boolean;
};

const SPAN = {
  multi: "col-span-2 row-span-2",
  single: "row-span-2",
  text: "",
} as const;

/** Little Pieces of Us — a CSS-grid gallery whose card size follows what each memory holds. */
export function MemoryGallery({ items }: { items: GalleryItem[] }) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const shown = useMemo(() => filterSort(items, query, order), [items, query, order]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="memory-search">
          Cari kenangan
        </label>
        <input
          id="memory-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kenangan…"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-rule bg-paper px-4 text-sm text-ink placeholder:text-ink-faint outline-none transition focus:border-accent-ink/50"
        />
        <label className="sr-only" htmlFor="memory-order">
          Urutkan
        </label>
        <select
          id="memory-order"
          value={order}
          onChange={(e) => setOrder(e.target.value as "newest" | "oldest")}
          className="min-h-11 rounded-full border border-rule bg-paper px-4 text-sm text-ink-soft outline-none focus:border-accent-ink/50"
        >
          <option value="newest">Terbaru</option>
          <option value="oldest">Terlama</option>
        </select>
      </div>

      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-soft">Nggak ada kenangan yang cocok dengan “{query}”.</p>
      ) : (
        <ul className="grid grid-flow-dense auto-rows-[9rem] grid-cols-2 gap-3 md:auto-rows-[11rem] md:grid-cols-4">
          {shown.map((m) => (
            <li key={m.id} className={SPAN[cardShape(m)]}>
              <Card m={m} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ m }: { m: GalleryItem }) {
  const shape = cardShape(m);
  const caption = (
    <span className="flex min-w-0 flex-col">
      {m.dateLabel ? <span className="font-mono text-xs text-ink-faint">{m.dateLabel}</span> : null}
      <span className="truncate font-display text-[15px] font-medium text-ink">{m.title}</span>
    </span>
  );

  return (
    <Link
      href={`/us/${m.id}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-rule bg-paper transition hover:border-accent-ink/40"
    >
      {shape === "text" ? (
        <span className="flex h-full flex-col gap-1 p-4">
          {m.dateLabel ? <span className="font-mono text-xs text-ink-faint">{m.dateLabel}</span> : null}
          <span className="line-clamp-2 font-display text-base font-medium text-ink">{m.title}</span>
          {m.description ? (
            <span className="line-clamp-2 text-sm leading-snug text-ink-soft md:line-clamp-3">{m.description}</span>
          ) : null}
        </span>
      ) : (
        <>
          <span
            className={cn(
              "grid min-h-0 flex-1 gap-0.5",
              shape === "multi" && "grid-cols-3 grid-rows-2",
            )}
          >
            {(shape === "multi" ? m.media.slice(0, 3) : m.media.slice(0, 1)).map((x, i) => (
              <span
                key={x.id}
                className={cn(
                  "relative min-h-0 overflow-hidden",
                  shape === "multi" && i === 0 && "col-span-2 row-span-2",
                )}
              >
                <MemoryThumb m={x} className="transition duration-500 group-hover:scale-[1.03]" />
                {shape === "multi" && i === 2 && m.media.length > 3 ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/50 font-mono text-sm text-white">
                    +{m.media.length - 3}
                  </span>
                ) : null}
              </span>
            ))}
          </span>
          <span className="px-3.5 py-2.5">{caption}</span>
        </>
      )}
      {m.sides ? (
        <span
          className="absolute top-2 right-2 rounded-full border border-rule bg-paper/90 px-2 py-0.5 text-xs text-accent-ink"
          title="Dua Sisi"
        >
          👀<span className="sr-only"> ada Dua Sisi</span>
        </span>
      ) : null}
    </Link>
  );
}
