import { cn } from "@/lib/utils";

/** A little handwritten note from the author, taped onto the page. */
export function HandNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <aside
      className={cn(
        "relative mx-auto w-full max-w-md -rotate-1 rounded-xl border border-accent/60 bg-blush/40 px-5 pt-5 pb-4 shadow-[var(--shadow-lift)]",
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute -top-2.5 left-1/2 h-5 w-16 -translate-x-1/2 rotate-2 rounded-sm bg-accent/50"
      />
      <p className="font-hand text-2xl leading-snug text-accent-ink whitespace-pre-line">{children}</p>
    </aside>
  );
}

/** The big card on top of Home: her photo + what he wrote. */
export function TakeoverHomeCard({
  greeting,
  closing,
  avatarUrl,
  name,
}: {
  greeting: string;
  closing: string | null;
  avatarUrl: string | null;
  name: string;
}) {
  return (
    <section
      aria-label="Hari ini punya kamu"
      className="relative overflow-hidden rounded-3xl border border-accent/60 bg-gradient-to-br from-blush/70 via-paper to-paper p-6 shadow-[var(--shadow-soft)]"
    >
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={name}
            className="h-20 w-20 flex-none rounded-full border-4 border-paper object-cover shadow-[var(--shadow-lift)]"
          />
        ) : (
          <span
            aria-hidden
            className="flex h-20 w-20 flex-none items-center justify-center rounded-full border-4 border-paper bg-accent/50 font-display text-3xl text-ink"
          >
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <p className="font-hand text-3xl leading-none text-accent-ink">hari ini punya kamu. ♡</p>
      </div>
      <p className="mt-5 whitespace-pre-line font-display text-xl leading-relaxed text-ink text-pretty">{greeting}</p>
      {closing ? (
        <p className="mt-4 border-t border-accent/40 pt-3 font-hand text-2xl text-accent-ink">{closing}</p>
      ) : null}
    </section>
  );
}
