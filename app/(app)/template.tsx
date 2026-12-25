"use client";

import { usePathname } from "next/navigation";
import { isCinematic } from "@/lib/takeover/logic";

// Full-screen pages run their own motion; the shared one would fight it.
const OWN_STAGE = ["/soundtrack", "/watch/room", "/photobooth"];

/** Re-mounts on every navigation, so each page fades in (see .page-in). */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const stage = isCinematic(path) || OWN_STAGE.some((p) => path.startsWith(p));
  return <div className={stage ? "page-in" : "page-in feature"}>{children}</div>;
}
