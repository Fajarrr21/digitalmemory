"use client";

import { useEffect } from "react";
import { linkWidget } from "@/lib/native-widget";

/** Inside the Android app: link the home-screen widget once signed in. Renders nothing. */
export function WidgetLink() {
  useEffect(() => void linkWidget(), []);
  return null;
}
