import type { Metadata } from "next";
import { Welcome } from "./welcome";

export const metadata: Metadata = {
  title: "our little universe",
  description: "a little place made for two.",
};

// Public front door: static on purpose. No names, no photos, no queries —
// nothing from inside the space may ever show up here.
export default function WelcomePage() {
  return <Welcome />;
}
