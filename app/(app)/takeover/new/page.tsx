import { getSpaceContext } from "@/lib/auth";
import { EditorPage } from "../editor-page";

export default async function NewTakeoverPage() {
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  return <EditorPage ctx={ctx} />;
}
