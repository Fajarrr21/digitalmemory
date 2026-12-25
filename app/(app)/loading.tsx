/** Shown while a page's data loads: the shape of a page, gently shimmering. */
export default function Loading() {
  return (
    <div role="status" className="flex flex-col gap-5">
      <span className="sr-only">Sebentar, lagi disiapkan…</span>
      <div aria-hidden className="skeleton h-4 w-40 rounded-full" />
      <div aria-hidden className="skeleton h-36 rounded-2xl" />
      <div aria-hidden className="grid grid-cols-2 gap-3">
        <div className="skeleton h-28 rounded-2xl" />
        <div className="skeleton h-28 rounded-2xl" />
      </div>
      <div aria-hidden className="skeleton h-20 rounded-2xl" />
    </div>
  );
}
