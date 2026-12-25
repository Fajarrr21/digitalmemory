"use client";

import { usePathname } from "next/navigation";
import { isCinematic } from "@/lib/takeover/logic";

// Full-screen pages run their own motion; the shared one would fight it.
const OWN_STAGE = ["/soundtrack", "/watch/room", "/photobooth", "/wrapped/"];

/** Re-mounts on every navigation, so each page fades in (see .page-in). */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const stage = isCinematic(path) || OWN_STAGE.some((p) => path.startsWith(p));
  // No .page-in on full-screen pages: its opacity animation makes a stacking context,
  // trapping their z-50 under the z-40 bottom nav on phones.
  return <div className={stage ? undefined : "page-in feature"}>{children}</div>;
}
