"use client";

import { useTransition } from "react";
import { PaperCard } from "@/components/ui/paper-card";
import { VoicePlayer } from "@/components/stay/voice-player";
import { deleteCapsuleItem } from "../actions";

export type ShownItem = {
  id: string;
  mine: boolean;
  who: string;
  kind: "note" | "wish";
  body: string | null;
  photoUrl: string | null;
  audioUrl: string | null;
  audioSeconds: number | null;
};

export function CapsuleItems({
  items,
  capsuleId,
  sealed,
}: {
  items: ShownItem[];
  capsuleId: string;
  sealed: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.id}>
          <PaperCard>
            <p className="font-mono text-[11px] text-ink-faint">
              {i.kind === "wish" ? "🌠 harapan" : "💌 catatan"} · dari {i.who}
            </p>
            {i.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.photoUrl} alt={`Foto dari ${i.who}`} className="mt-3 w-full rounded-xl object-cover" />
            ) : null}
            {i.body ? <p className="mt-3 whitespace-pre-wrap text-ink">{i.body}</p> : null}
            {i.audioUrl ? <VoicePlayer src={i.audioUrl} knownSeconds={i.audioSeconds} className="mt-3" /> : null}
            {sealed && i.mine ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => start(() => deleteCapsuleItem(i.id, capsuleId))}
                className="mt-3 text-xs text-ink-faint hover:text-accent-ink"
              >
                Keluarkan dari kapsul
              </button>
            ) : null}
          </PaperCard>
        </li>
      ))}
    </ul>
  );
}
