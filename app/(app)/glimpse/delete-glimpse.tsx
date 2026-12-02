"use client";

import { useState, useTransition } from "react";
import { deleteGlimpse } from "./actions";

/** Two taps to take a photo back (gone for both of you). */
export function DeleteGlimpse({ id }: { id: string }) {
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => (sure ? start(() => void deleteGlimpse(id)) : setSure(true))}
      onBlur={() => setSure(false)}
      className="-m-2 min-h-11 min-w-11 p-2 text-right underline-offset-2 hover:text-[#9a5560] hover:underline"
      aria-label={sure ? "Yakin tarik foto ini?" : "Tarik foto ini"}
    >
      {pending ? "…" : sure ? "yakin?" : "tarik"}
    </button>
  );
}
