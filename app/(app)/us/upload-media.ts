"use client";

import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { extFromMime, type MediaKind } from "@/lib/media-config";

export type PickedMedia = { id: string; file: File; kind: MediaKind; previewUrl: string };

async function readImageDims(file: Blob) {
  try {
    const bmp = await createImageBitmap(file);
    const d = { width: bmp.width, height: bmp.height };
    bmp.close();
    return d;
  } catch {
    return null;
  }
}

/** Compress + upload picked files to `{space}/{owner}/{group}/…`; returns media metas. Throws on failure. */
export async function uploadMemoryMedia(
  items: PickedMedia[],
  spaceId: string,
  ownerId: string,
  onProgress: (done: number) => void,
) {
  const supabase = createClient();
  const group = crypto.randomUUID();
  const metas = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    let toUpload: Blob = it.file;
    let width: number | null = null;
    let height: number | null = null;
    if (it.kind === "image") {
      toUpload = await imageCompression(it.file, { maxSizeMB: 1.5, maxWidthOrHeight: 1920, useWebWorker: true });
      const d = await readImageDims(toUpload);
      width = d?.width ?? null;
      height = d?.height ?? null;
    }
    const path = `${spaceId}/${ownerId}/${group}/${crypto.randomUUID()}.${extFromMime(it.file.type)}`;
    const { error: upErr } = await supabase.storage
      .from("media")
      .upload(path, toUpload, { contentType: it.file.type, upsert: false });
    if (upErr) throw new Error(upErr.message);
    metas.push({ storage_path: path, type: it.kind, mime: it.file.type, size_bytes: toUpload.size, width, height, duration: null });
    onProgress(i + 1);
  }
  return metas;
}
