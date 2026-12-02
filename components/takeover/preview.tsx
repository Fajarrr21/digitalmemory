import { BrandMark } from "@/components/brand-mark";
import { NOTE_PAGES, NOTE_PAGE_LABEL, presetCss, type AccentKey, type NotePage } from "@/lib/takeover/logic";
import { HandNote, TakeoverHomeCard } from "./pieces";

/** What she sees, in a phone-sized frame, with the chosen colours. Same pieces as the real app. */
export function TakeoverPreview({
  appName,
  accent,
  greeting,
  notes,
  closing,
  name,
  avatarUrl,
}: {
  appName: string;
  accent: AccentKey;
  greeting: string;
  notes: Partial<Record<NotePage, string>>;
  closing: string | null;
  name: string;
  avatarUrl: string | null;
}) {
  return (
    <div className="tk-preview mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border-4 border-rule bg-ground">
      <style>{presetCss(accent, ".tk-preview")}</style>
      <div className="flex items-center gap-2 border-b border-rule px-4 py-3">
        <BrandMark className="h-7 w-7" />
        <span className="font-display font-medium text-ink">{appName || "…"}</span>
      </div>
      <div className="flex flex-col gap-5 p-4">
        <TakeoverHomeCard greeting={greeting || "…"} closing={closing} name={name} avatarUrl={avatarUrl} />
        {NOTE_PAGES.filter((p) => notes[p]).map((p) => (
          <div key={p} className="flex flex-col gap-2">
            <p className="font-mono text-xs text-ink-faint">di halaman {NOTE_PAGE_LABEL[p]}</p>
            <HandNote>{notes[p]}</HandNote>
          </div>
        ))}
      </div>
      <div className="flex justify-around border-t border-rule bg-paper/90 py-2 text-[11px] text-ink-faint">
        <span>Home</span>
        <span>Diary</span>
        <span>Calendar</span>
        <span>Album</span>
        <span>Songs</span>
        <span className="text-accent-ink">Kamu</span>
      </div>
    </div>
  );
}
