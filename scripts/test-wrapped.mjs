/**
 * Integration test buat "our year in moments." (migration 0035) — lawan DB beneran.
 *   node --env-file=.env.local scripts/test-wrapped.mjs
 *
 * Pakai edisi palsu tahun 2099 (masih "berjalan") + 2020 (sudah lewat), dihapus
 * di akhir. Menguji: client nggak bisa bikin/ubah edisi, refleksi privat
 * nggak kebaca pasangan sampai dibagi, nggak bisa nulis atas nama orang lain,
 * tahun yang sudah lewat terkunci, progress baca cuma milik sendiri.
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

info("0. Tabel dari migration 0035");
{
  const { error } = await admin.from("annual_wrapped").select("id").limit(1);
  if (error) {
    bad(`tabel annual_wrapped belum ada — jalanin dulu supabase/migrations/0035_our_year_in_moments.sql. (${error.message})`);
    process.exit(1);
  }
  ok("annual_wrapped siap.");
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
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: profile?.user?.email });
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
const editions = [];

async function edition(year, status = "live") {
  await admin.from("annual_wrapped").delete().eq("space_id", spaceId).eq("year", year);
  const { data, error } = await admin.from("annual_wrapped").insert({ space_id: spaceId, year, status }).select("id").single();
  if (error) throw new Error(error.message);
  editions.push(data.id);
  return data.id;
}

try {
  const live = await edition(2099);
  const past = await edition(2020, "finalized");

  info("1. Edisi cuma ditulis server");
  {
    const { error } = await asAuthor.from("annual_wrapped").insert({ space_id: spaceId, year: 2098 });
    expect(!!error, "client nggak bisa bikin edisi.", "client BISA bikin edisi!");
    const { data } = await asAuthor.from("annual_wrapped").update({ status: "finalized" }).eq("id", live).select("id");
    expect(!data?.length, "client nggak bisa mengubah edisi.", "client BISA mengubah edisi!");
    const { data: seen } = await asKeeper.from("annual_wrapped").select("id").eq("id", live);
    expect(seen?.length === 1, "anggota bisa membaca edisi.", "anggota nggak bisa membaca edisi.");
  }

  info("2. Refleksi privat sampai dibagi");
  {
    const { error } = await asAuthor.from("annual_wrapped_responses").insert({
      wrapped_id: live, user_id: author.user_id, question_key: "happiest", answer: "[test] rahasia", visibility: "private",
    });
    expect(!error, "nulis jawaban sendiri bisa.", `nulis jawaban gagal: ${error?.message}`);
    let { data } = await asKeeper.from("annual_wrapped_responses").select("answer").eq("wrapped_id", live);
    expect(!data?.length, "jawaban privat nggak kebaca pasangan.", "jawaban privat KEBACA pasangan!");
    await asAuthor.from("annual_wrapped_responses").update({ visibility: "shared" }).eq("wrapped_id", live).eq("user_id", author.user_id);
    ({ data } = await asKeeper.from("annual_wrapped_responses").select("answer").eq("wrapped_id", live));
    expect(data?.length === 1, "setelah dibagi, pasangan bisa baca.", "jawaban yang dibagi nggak kebaca.");
    const { error: forged } = await asKeeper.from("annual_wrapped_responses").insert({
      wrapped_id: live, user_id: author.user_id, question_key: "proud", answer: "[test] palsu",
    });
    expect(!!forged, "nggak bisa nulis atas nama pasangan.", "BISA nulis atas nama pasangan!");
    const { data: edited } = await asKeeper.from("annual_wrapped_responses").update({ answer: "[test] diubah" })
      .eq("wrapped_id", live).eq("user_id", author.user_id).select("id");
    expect(!edited?.length, "nggak bisa mengubah jawaban pasangan.", "BISA mengubah jawaban pasangan!");
  }

  info("3. Sorotan");
  {
    const { error } = await asKeeper.from("annual_wrapped_highlights").insert({
      wrapped_id: live, selected_by: keeper.user_id, source_type: "custom", highlight_type: "milestone", title: "[test] momen", happened_on: "2099-03-01",
    });
    expect(!error, "nambah momen sendiri bisa.", `nambah momen gagal: ${error?.message}`);
    const { data } = await asAuthor.from("annual_wrapped_highlights").select("id").eq("wrapped_id", live);
    expect(data?.length === 1, "pasangan bisa lihat sorotannya.", "sorotan nggak kebaca pasangan.");
    const { data: gone } = await asAuthor.from("annual_wrapped_highlights").delete().eq("wrapped_id", live).select("id");
    expect(!gone?.length, "nggak bisa hapus sorotan pasangan.", "BISA hapus sorotan pasangan!");
    const { error: two } = await asKeeper.from("annual_wrapped_highlights").insert([
      { wrapped_id: live, selected_by: keeper.user_id, source_type: "footprint", source_id: "memory:aaaa", highlight_type: "chapter" },
      { wrapped_id: live, selected_by: keeper.user_id, source_type: "footprint", source_id: "memory:bbbb", highlight_type: "chapter" },
    ]);
    expect(!!two, "bab favorit cuma satu per orang.", "bisa pilih dua bab favorit!");
  }

  info("4. Tahun yang sudah lewat terkunci");
  {
    const { error } = await asAuthor.from("annual_wrapped_responses").insert({
      wrapped_id: past, user_id: author.user_id, question_key: "happiest", answer: "[test] telat",
    });
    expect(!!error, "nggak bisa nulis refleksi di tahun yang sudah lewat.", "BISA nulis di tahun yang sudah lewat!");
    const { error: hl } = await asAuthor.from("annual_wrapped_highlights").insert({
      wrapped_id: past, selected_by: author.user_id, source_type: "custom", highlight_type: "milestone", title: "[test]", happened_on: "2020-05-01",
    });
    expect(!!hl, "nggak bisa nambah sorotan di tahun yang sudah lewat.", "BISA nambah sorotan di tahun yang sudah lewat!");
    const { error: rx } = await asAuthor.from("annual_wrapped_reactions").insert({
      wrapped_id: past, user_id: author.user_id, page_key: "numbers", reaction_type: "remember",
    });
    expect(!rx, "reaksi tetap boleh di tahun yang sudah lewat.", `reaksi gagal: ${rx?.message}`);
  }

  info("5. Progress baca milik sendiri");
  {
    const { error } = await asAuthor.from("annual_wrapped_views").insert({ wrapped_id: live, user_id: author.user_id, last_page: 3 });
    expect(!error, "nyimpen progress sendiri bisa.", `progress gagal: ${error?.message}`);
    const { data } = await asKeeper.from("annual_wrapped_views").select("last_page").eq("wrapped_id", live);
    expect(!data?.length, "progress nggak kebaca pasangan.", "progress KEBACA pasangan!");
    const { error: forged } = await asKeeper.from("annual_wrapped_views").insert({ wrapped_id: live, user_id: author.user_id, last_page: 9 });
    expect(!!forged, "nggak bisa nyimpen progress atas nama pasangan.", "BISA nyimpen progress atas nama pasangan!");
  }
} catch (e) {
  bad(`error: ${e.message}`);
} finally {
  if (editions.length) await admin.from("annual_wrapped").delete().in("id", editions);
  info("Data test dihapus.");
}
