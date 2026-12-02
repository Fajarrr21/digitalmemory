/**
 * Integration test buat widget devices (migration 0034) — lawan DB beneran.
 *   node --env-file=.env.local scripts/test-devices.mjs
 *
 * Menguji: devices owner-only (pasangan nggak bisa lihat / ubah / hapus),
 * nggak bisa insert langsung dari client, pemilik cuma bisa ubah
 * private_mode/label (token_hash & user_id terkunci), hash wajib 64 hex.
 * Semua data test dihapus di akhir.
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

info("0. Tabel dari migration 0034");
{
  const { error } = await admin.from("devices").select("id").limit(1);
  if (error) {
    bad(`tabel devices belum ada — jalanin dulu supabase/migrations/0034_devices.sql. (${error.message})`);
    process.exit(1);
  }
  ok("devices siap.");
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
    bad(`gagal bikin sesi: ${linkError.message}`);
    process.exit(1);
  }
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { error } = await client.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
  if (error) {
    bad(`gagal login: ${error.message}`);
    process.exit(1);
  }
  return client;
}

const asAuthor = await signInAs(author.user_id);
const asKeeper = await signInAs(keeper.user_id);
const hex = () => crypto.randomUUID().replace(/-/g, "").repeat(2);
const created = [];

try {
  info("1. Insert");
  const { data: direct } = await asAuthor
    .from("devices")
    .insert({ user_id: author.user_id, space_id: spaceId, token_hash: hex() })
    .select("id");
  if (direct?.length) created.push(direct[0].id);
  expect(!direct?.length, "client nggak bisa bikin device sendiri (cuma server).", "BOCOR: client bisa insert device!");

  const { error: badHash } = await admin.from("devices").insert({ user_id: author.user_id, space_id: spaceId, token_hash: "nope" });
  expect(!!badHash, "token_hash wajib 64 hex.", "hash ngawur diterima!");

  const { data: dev } = await admin
    .from("devices")
    .insert({ user_id: author.user_id, space_id: spaceId, token_hash: hex(), label: "[test-devices]" })
    .select("id")
    .single();
  created.push(dev.id);

  info("2. Baca");
  const { data: own } = await asAuthor.from("devices").select("id, token_hash").eq("id", dev.id);
  expect(own?.length === 1, "pemilik bisa lihat device-nya.", "pemilik nggak bisa lihat!");
  const { data: other } = await asKeeper.from("devices").select("id").eq("id", dev.id);
  expect(!other?.length, "pasangan nggak bisa lihat device-mu.", "BOCOR: pasangan bisa lihat device!");

  info("3. Ubah");
  const { data: priv } = await asAuthor.from("devices").update({ private_mode: true }).eq("id", dev.id).select("private_mode");
  expect(priv?.[0]?.private_mode === true, "pemilik bisa nyalakan mode privat.", "mode privat gagal diubah!");
  const { error: tok } = await asAuthor.from("devices").update({ token_hash: hex() }).eq("id", dev.id);
  expect(!!tok, "token_hash nggak bisa diubah client.", "BOCOR: token_hash bisa diubah!");
  const { error: who } = await asAuthor.from("devices").update({ user_id: keeper.user_id }).eq("id", dev.id);
  expect(!!who, "user_id nggak bisa dipindah.", "BOCOR: user_id bisa dipindah!");
  const { data: kUpd } = await asKeeper.from("devices").update({ private_mode: false }).eq("id", dev.id).select("id");
  expect(!kUpd?.length, "pasangan nggak bisa ubah device-mu.", "BOCOR: pasangan bisa ubah!");

  info("4. Lepas");
  const { data: kDel } = await asKeeper.from("devices").delete().eq("id", dev.id).select("id");
  expect(!kDel?.length, "pasangan nggak bisa melepas device-mu.", "BOCOR: pasangan bisa hapus!");
  const { data: aDel } = await asAuthor.from("devices").delete().eq("id", dev.id).select("id");
  expect(aDel?.length === 1, "pemilik bisa melepas.", "pemilik gagal melepas!");
} finally {
  if (created.length) await admin.from("devices").delete().in("id", created);
  console.log("\nData test dibersihkan.");
}
