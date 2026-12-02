import { cn } from "@/lib/utils";

export type ThumbMedia = { id: string; type: string; url: string | null; alt: string | null };

/** A fixed-frame cover crop of one photo/video — never its natural height. */
export function MemoryThumb({ m, className }: { m: ThumbMedia; className?: string }) {
  const base = cn("h-full w-full bg-paper-2 object-cover", className);
  if (!m.url) return <div className={base} aria-hidden />;
  return m.type === "video" ? (
    <video src={`${m.url}#t=0.1`} muted playsInline preload="metadata" className={base} aria-label={m.alt ?? "video"} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={m.url} alt={m.alt ?? ""} loading="lazy" className={base} />
  );
}
