import type { WrappedReaction } from "@/lib/supabase/database.types";

// ✏️ Semua tulisan "our year in moments." ada di sini.

export const TITLE = "our year in moments. ♡";

export const REACTIONS: { key: WrappedReaction; emoji: string; label: string }[] = [
  { key: "remember", emoji: "♡", label: "aku ingat ini" },
  { key: "special", emoji: "🥺", label: "ini spesial" },
  { key: "favorite", emoji: "🥰", label: "favoritku" },
  { key: "again", emoji: "✨", label: "ayo ulangi" },
];

/** Halaman 10 — tanpa AI, jawabannya punya kalian sendiri. */
export const REFLECT = [
  { key: "happiest", q: "Kapan kamu paling bahagia tahun ini?" },
  { key: "hardest", q: "Apa yang paling berat, dan apa yang membantumu melewatinya?" },
  { key: "proud", q: "Apa yang bikin kamu bangga sama kita?" },
  { key: "remember", q: "Satu hal kecil yang ingin kamu ingat terus?" },
  { key: "differently", q: "Apa yang ingin kita lakukan dengan cara lain?" },
] as const;

/** Halaman 11 — untuk tahun berikutnya. */
export const NEXT = [
  { key: "hope", q: "Harapanmu untuk tahun depan?" },
  { key: "together", q: "Satu hal yang ingin kita lakukan berdua?" },
  { key: "todo", q: "Tempat atau hal yang belum sempat kita coba?" },
  { key: "note_to_self", q: "Pesan untuk kita di akhir tahun depan?" },
] as const;

export const RESPONSE_KEYS: readonly string[] = [...REFLECT, ...NEXT].map((q) => q.key);

/** Sampul berganti tiap tahun — dipilih berurutan dari daftar ini. */
export const COVERS = [
  { sky: ["#1f1a33", "#3a2440", "#5a2f3a"], glow: "#f2c98a", line: "tahun pertama kita." },
  { sky: ["#132430", "#23384a", "#3b4c5c"], glow: "#a9d1e8", line: "tahun kedua, masih kita." },
  { sky: ["#1e2a1f", "#334430", "#55603c"], glow: "#e8d58a", line: "tumbuh pelan-pelan." },
  { sky: ["#2b1a24", "#4a2436", "#6d3446"], glow: "#eda9b2", line: "satu tahun lagi, berdua." },
] as const;

export const coverFor = (year: number, firstYear: number) =>
  COVERS[Math.max(0, year - firstYear) % COVERS.length];

export const STAT_LABELS: Record<string, { emoji: string; one: string; href: string }> = {
  days: { emoji: "🔥", one: "hari kita sama-sama datang", href: "/flame" },
  letters: { emoji: "💌", one: "surat", href: "/letter" },
  memories: { emoji: "🌷", one: "kenangan", href: "/us" },
  photos: { emoji: "🖼️", one: "foto & video", href: "/album" },
  glimpses: { emoji: "📸", one: "sekilas", href: "/glimpse" },
  ratings: { emoji: "📝", one: "hari yang dinilai", href: "/diary" },
  activities: { emoji: "📓", one: "catatan yang dibagi", href: "/diary" },
  watch: { emoji: "🎬", one: "tontonan bareng", href: "/watch/history" },
  photobooth: { emoji: "🎞️", one: "sesi photobooth", href: "/photobooth" },
  songs: { emoji: "🎧", one: "lagu yang dibagi", href: "/letter" },
};

export const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
