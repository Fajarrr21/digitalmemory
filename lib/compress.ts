import imageCompression, { type Options } from "browser-image-compression";

// The library's Web Worker would otherwise importScripts() itself from
// cdn.jsdelivr.net — third-party code at runtime, and blocked by our CSP.
// We serve the same file ourselves. Bump the name when the package is upgraded.
const LIB = "/vendor/browser-image-compression-2.0.2.js";

/** browser-image-compression, with the worker library loaded from our own origin. */
export function compressImage(file: File, options: Options) {
  return imageCompression(file, { ...options, libURL: new URL(LIB, window.location.origin).href });
}
