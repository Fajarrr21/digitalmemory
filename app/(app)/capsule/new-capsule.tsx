"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { PaperCard } from "@/components/ui/paper-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { createCapsule, type CapsuleState } from "./actions";

const field = "rounded-xl border border-rule bg-ground px-3 py-2 text-ink";

// ✏️ The default open date — your first anniversary.
const DEFAULT_OPEN = "2027-11-01";

export function NewCapsule({ today, openOn, title }: { today: string; openOn?: string; title?: string }) {
  const open = openOn && /^\d{4}-\d{2}-\d{2}$/.test(openOn) ? openOn : DEFAULT_OPEN;
  const [state, action, pending] = useActionState<CapsuleState, FormData>(createCapsule, {});
  return (
    <PaperCard>
      <Eyebrow>kapsul baru</Eyebrow>
      <form action={action} className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
          Nama kapsul
          <input name="title" required maxLength={80} defaultValue={title?.slice(0, 80) || "Satu tahun kita"} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
          Dibuka pada
          <input
            type="date"
            name="open_on"
            required
            min={today}
            defaultValue={open > today ? open : undefined}
            className={field}
          />
        </label>
        {state.error ? <p className="text-sm text-accent-ink">{state.error}</p> : null}
        <Button type="submit" disabled={pending}>
          {pending ? "…" : "🕰️ Buat kapsul"}
        </Button>
      </form>
    </PaperCard>
  );
}
