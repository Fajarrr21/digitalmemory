/**
 * Integration test buat Hari Ini Punya Kamu (migration 0032) — lawan DB beneran.
 *   node --env-file=.env.local scripts/test-takeover.mjs
 * Keeper cuma bisa baca takeover hari ini (timezone-nya) atau sebelumnya;
 * yang akan datang nggak kelihatan sama sekali. Cuma author yang menulis.
 * Data test (app_name diawali TAG) dihapus lagi di akhir.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const ok = (m) => console.log(`  \x1b[32m✓\x1b[0m ${m}`);
const bad = (m) => {
  console.log(`  \x1b[31m✗ ${m}\x1b[0m`);
  process.exitCode = 1;
};
const info = (m) => console.log(`\n\x1b[36m${m}\x1b[0m`);
const expect = (cond, yes, no) => (cond ? ok(yes) : bad(no));
const TAG = "__test_takeover__";

info("0. Tabel dari migration 0032");
{
  const { error } = await admin.from("takeover_days").select("id").limit(1);
  if (error) {
    bad(`tabel takeover_days belum ada — jalanin dulu supabase/migrations/0032_takeover.sql. (${error.message})`);
    process.exit(1);
  }
  ok("takeover_days siap.");
}

const { data: members } = await admin.from("space_members").select("user_id, space_id, role");
const author = members?.find((m) => m.role === "author");
const keeper = members?.find((m) => m.role === "keeper");
if (!author || !keeper) {
  bad("space belum punya dua anggota.");
  process.exit(1);
}
const spaceId = author.space_id;

async function signInAs(userId) {
  const { data: profile } = await admin.auth.admin.getUserById(userId);
  const email = profile?.user?.email;
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError) {
    bad(`gagal bikin sesi buat ${email}: ${linkError.message}`);
    process.exit(1);
  }
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { error } = await client.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
  if (error) {
    bad(`gagal login sebagai ${email}: ${error.message}`);
    process.exit(1);
  }
  return client;
}

// "Today" in HER timezone — the same rule the RLS policy uses.
const { data: kp } = await admin.from("profiles").select("timezone").eq("id", keeper.user_id).single();
const tz = kp?.timezone || "Asia/Jakarta";
const iso = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
const today = iso(new Date());
const shift = (days) => {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const tomorrow = shift(1);
const farFuture = shift(400);
const past = shift(-400);

const A = await signInAs(author.user_id);
const K = await signInAs(keeper.user_id);
const row = (day, label) => ({
  space_id: spaceId,
  created_by: author.user_id,
  day,
  app_name: `${TAG}${label}`.slice(0, 40),
  accent: "rose",
  greeting: "halo",
  notes: { home: "hai" },
});

const made = [];
try {
  info("1. Cuma author yang menulis");
  const { error: kIns } = await K.from("takeover_days").insert({ ...row(past, "k"), created_by: keeper.user_id });
  expect(kIns, "keeper ditolak insert.", "keeper BISA insert!");
  const { error: asOther } = await A.from("takeover_days").insert({ ...row(shift(-401), "x"), created_by: keeper.user_id });
  expect(asOther, "author ditolak menulis atas nama keeper.", "author BISA menulis atas nama keeper!");

  for (const [day, label] of [[past, "past"], [farFuture, "future"], [tomorrow, "tomorrow"], [today, "today"]]) {
    const { data, error } = await A.from("takeover_days").insert(row(day, label)).select("id, day").single();
    if (error?.code === "23505") {
      console.log(`  · ${label} (${day}) sudah dipakai takeover asli — dilewati.`);
      continue;
    }
    expect(!error, `author bikin takeover ${label}.`, `author gagal (${label}): ${error?.message}`);
    if (data) made.push({ ...data, label });
  }

  const { error: badNote } = await A.from("takeover_days").insert({ ...row(shift(-402), "n"), notes: { us: "x" } });
  expect(badNote, "check constraint menolak halaman catatan yang nggak dikenal.", "catatan ke halaman asing LOLOS!");

  info(`2. Keeper (hari ini = ${today}, ${tz}) cuma lihat hari ini dan sebelumnya`);
  const { data: seen } = await K.from("takeover_days").select("id, day").like("app_name", `${TAG}%`);
  const seenDays = new Set((seen ?? []).map((s) => s.day));
  for (const m of made) {
    const visible = seenDays.has(m.day);
    if (m.day <= today) expect(visible, `keeper lihat ${m.label}.`, `keeper TIDAK lihat ${m.label}.`);
    else expect(!visible, `${m.label} tersembunyi dari keeper.`, `keeper BISA lihat ${m.label}!`);
  }
  const fut = made.find((m) => m.label === "future");
  if (fut) {
    const { data: direct } = await K.from("takeover_days").select("greeting").eq("id", fut.id);
    expect((direct ?? []).length === 0, "query langsung by id ke takeover besok tetap kosong.", "bocor lewat id!");
  }

  info("3. Keeper nggak bisa ubah atau hapus");
  const target = made.find((m) => m.label === "past");
  if (target) {
    await K.from("takeover_days").update({ greeting: "diubah keeper" }).eq("id", target.id);
    const { data: after } = await admin.from("takeover_days").select("greeting").eq("id", target.id).single();
    expect(after?.greeting === "halo", "update keeper nggak berefek.", "keeper BISA update!");
    await K.from("takeover_days").delete().eq("id", target.id);
    const { data: still } = await admin.from("takeover_days").select("id").eq("id", target.id);
    expect(still?.length === 1, "delete keeper nggak berefek.", "keeper BISA hapus!");
  }

  info("4. Author lihat semuanya");
  const { data: aSeen } = await A.from("takeover_days").select("id").like("app_name", `${TAG}%`);
  expect(aSeen?.length === made.length, `author lihat ${made.length} baris.`, `author cuma lihat ${aSeen?.length}.`);
} finally {
  await admin.from("takeover_days").delete().like("app_name", `${TAG}%`);
  console.log("\n  (data test dibersihkan)");
}
