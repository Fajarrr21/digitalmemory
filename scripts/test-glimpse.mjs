/**
 * Integration test buat Sekilas (migration 0033) — lawan DB beneran.
 *   node --env-file=.env.local scripts/test-glimpse.mjs
 *
 * Menguji: kirim cuma SEBAGAI diri sendiri KE pasangan, nggak bisa ke diri
 * sendiri, foto wajib di folder glimpse milik sendiri, caption ≤80, cuma
 * penerima yang bisa menandai dilihat (glimpse_seen), nggak ada UPDATE
 * langsung, cuma pengirim yang bisa menarik. Semua data test dihapus di akhir.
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

info("0. Tabel dari migration 0033");
{
  const { error } = await admin.from("glimpses").select("id").limit(1);
  if (error) {
    bad(`tabel glimpses belum ada — jalanin dulu supabase/migrations/0033_glimpses.sql. (${error.message})`);
    process.exit(1);
  }
  ok("glimpses siap.");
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
const created = [];

const path = (owner, folder = "glimpse") => `${spaceId}/${owner}/${folder}/test-${crypto.randomUUID()}.jpg`;
const row = (o = {}) => ({
  space_id: spaceId,
  sender_id: author.user_id,
  recipient_id: keeper.user_id,
  photo_path: path(author.user_id),
  caption: "[test-glimpse]",
  ...o,
});
async function insert(client, r) {
  const { data, error } = await client.from("glimpses").insert(r).select("id").maybeSingle();
  if (data) created.push(data.id);
  return { data, error };
}

try {
  info("1. Kirim");
  const good = await insert(asAuthor, row());
  expect(!good.error && good.data, "author kirim ke keeper ✓", `kirim normal gagal: ${good.error?.message}`);

  const asOther = await insert(asAuthor, row({ sender_id: keeper.user_id, recipient_id: author.user_id, photo_path: path(keeper.user_id) }));
  expect(!asOther.data, "nggak bisa kirim SEBAGAI pasangan.", "BOCOR: bisa kirim sebagai orang lain!");

  const toSelf = await insert(asAuthor, row({ recipient_id: author.user_id }));
  expect(!toSelf.data, "nggak bisa kirim ke diri sendiri.", "BOCOR: bisa kirim ke diri sendiri!");

  const foreign = await insert(asAuthor, row({ photo_path: path(keeper.user_id) }));
  expect(!foreign.data, "foto dari folder pasangan ditolak.", "BOCOR: foto folder orang lain diterima!");

  const wrongFolder = await insert(asAuthor, row({ photo_path: path(author.user_id, "stay") }));
  expect(!wrongFolder.data, "foto di luar folder glimpse ditolak.", "foto folder lain diterima!");

  const sneaky = await insert(asAuthor, row({ photo_path: `${spaceId}/${author.user_id}/glimpse/../../x.jpg` }));
  expect(!sneaky.data, "path dengan .. ditolak.", "path .. diterima!");

  const preSeen = await insert(asAuthor, row({ seen_at: new Date().toISOString() }));
  expect(!preSeen.data, "nggak bisa kirim yang sudah 'dilihat'.", "bisa kirim dengan seen_at terisi!");

  const longCap = await insert(asAuthor, row({ caption: "x".repeat(81) }));
  expect(!longCap.data, "caption >80 ditolak.", "caption 81 huruf diterima!");

  const id = good.data?.id;
  info("2. Baca");
  const { data: kSees } = await asKeeper.from("glimpses").select("id").eq("id", id);
  expect(kSees?.length === 1, "penerima bisa lihat.", "penerima nggak bisa lihat!");
  const { data: aSees } = await asAuthor.from("glimpses").select("id").eq("id", id);
  expect(aSees?.length === 1, "pengirim bisa lihat.", "pengirim nggak bisa lihat!");

  info("3. Dilihat");
  const { data: directUpd } = await asKeeper.from("glimpses").update({ seen_at: new Date().toISOString() }).eq("id", id).select("id");
  expect(!directUpd?.length, "UPDATE langsung nggak bisa.", "BOCOR: UPDATE langsung jalan!");
  const { error: senderSeen } = await asAuthor.rpc("glimpse_seen", { p_glimpse: id });
  expect(!!senderSeen, "pengirim nggak bisa menandai dilihat.", "pengirim bisa menandai dilihat!");
  const { error: rcptSeen } = await asKeeper.rpc("glimpse_seen", { p_glimpse: id });
  const { data: after } = await admin.from("glimpses").select("seen_at").eq("id", id).single();
  expect(!rcptSeen && after?.seen_at, "penerima menandai dilihat ✓", `glimpse_seen gagal: ${rcptSeen?.message}`);

  info("4. Tarik");
  const { data: kDel } = await asKeeper.from("glimpses").delete().eq("id", id).select("id");
  expect(!kDel?.length, "penerima nggak bisa menghapus.", "BOCOR: penerima bisa hapus!");
  const { data: aDel } = await asAuthor.from("glimpses").delete().eq("id", id).select("id");
  expect(aDel?.length === 1, "pengirim bisa menarik.", "pengirim gagal menarik!");
} finally {
  if (created.length) await admin.from("glimpses").delete().in("id", created);
  console.log("\nData test dibersihkan.");
}
