# A little place made for you

**Live:** https://digitalmemory-two.vercel.app · Repo: github.com/Fajarrr21/digitalmemory · Deploy: Vercel (auto-deploys on push to `main`).

A private digital journal & love-letter space for one specific person. Not social
media, not an admin dashboard — a small, warm digital home. See the full plan:
https://claude.ai/code/artifact/7306fae6-d808-44ed-b085-e238b4786a1b

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Supabase
(Auth + Postgres + Storage) · Vercel. Zod for validation, `motion` for animation,
`browser-image-compression` for client-side media, `date-fns` + `@date-fns/tz`
for timezone-aware dates, Vitest for unit tests.

## Commands
- `npm run dev` — dev server
- `npm run build` — production build (also runs TS check)
- `npm run typecheck` — `tsc --noEmit`
- `npm test` — Vitest unit tests

## First-time Supabase setup (required to actually run)
1. Create a project at supabase.com. Copy the URL + anon key + service-role key
   into `.env.local` (template in `.env.local.example`).
2. In the SQL editor, run `supabase/migrations/0001_init.sql` then
   `supabase/migrations/0002_rls.sql`.
3. Auth → Users: create two users (the Keeper = her, the Author = you).
   Auth → Providers → Email: turn OFF "Allow new users to sign up" (invite-only).
4. Edit the two emails in `supabase/setup_space.sql`, then run it once. It creates
   the shared space, memberships, and a few starter letters.

## Architecture notes / conventions
- **Two-person "space" model.** Every content row has `space_id`; RLS reduces to
  `is_member(space_id)` (+ `has_role(space_id,'author')` for author-only writes).
- **Roles:** `keeper` (her — journals) and `author` (you — writes letters, seeds
  messages). Author tooling lives under `/author` (built later), never a
  visible admin panel. NOTE: Our Little Universe memories are co-authored — both
  members add/delete them (migration 0007), so they're no longer author-only.
- **Supabase clients:** `lib/supabase/client.ts` (browser), `server.ts` (RSC/actions,
  runs as user, RLS on), `admin.ts` (service-role, RLS BYPASS — trusted server only,
  guarded by `server-only`). Session refresh + route guard in `proxy.ts`.
- **Timezone:** the user's day comes from `profiles.timezone`, computed server-side
  via `lib/date.ts`. Never trust UTC or the device clock for "today".
- **Daily Letter (Phase 2):** ONE per (recipient, date), enforced by DB unique
  constraint `uq_letter_per_day`. Assignment is race-safe via the admin client with
  `insert … on conflict do nothing` then re-read. Letter text is **snapshotted** onto
  `daily_letters` so editing the pool never rewrites history.
- **⚠ No runtime AI letter generation.** Daily Letters come from a human-written
  `letter_pool` (they must sound like you, not AI). The ONE place runtime AI exists
  is **little words.** (`/words`), and only as a writing aid the writer invokes
  on their own text — it never writes or sends anything on its own.
  (Second, same-spirit exception: the quiz's ✨ decoy suggester on `/quiz`,
  invoked by the player on their own answers, always editable.
  Third: the ✨ idea suggester on `/dice/custom` — ideas the writer picks
  and edits, never saved or dealt by itself.)
- **Design system** in `app/globals.css`: semantic CSS-variable color tokens
  (`bg-ground`, `text-ink`, `bg-paper`, `text-accent-ink`, …) that auto-resolve for
  light / dark / system. Fonts: Fraunces (display), Instrument Sans (body), Caveat
  (handwritten accents), IBM Plex Mono (metadata). Keep pink an accent, not a flood.
  Hand-drawn marks: `components/ui/scribble.tsx` (rough-notation underline/
  highlight/circle, accent ink). Real celebrations only: `heartBurst()` in
  `components/ui/heart-burst.ts` (canvas-confetti hearts; flame milestone,
  capsule unsealed, board win, quiz result). Both respect reduced motion.
- **Media:** private Storage bucket `media`, keys `{space_id}/{owner_id}/…`, served
  via short-lived signed URLs. Storage RLS mirrors table RLS.

## Structure
`app/(auth)` sign-in · `app/(app)` authed shell + feature pages · `app/auth/*` routes
· `lib/` supabase/date/greeting/auth/env · `components/` ui + nav · `supabase/`
migrations + setup.

## Status — MVP COMPLETE ✅
- Phase 1 Foundation · Phase 2 Daily Letter · Phase 3 Rating + Activity + media ·
  Phase 4 Timeline + Calendar · Phase 5 Our Memories — all done & verified against
  the live DB/Storage (scripts/test-*.mjs).
- Routes: `/` home · `/letter` · `/today` (rating + activity composer) · `/diary`
  timeline · `/diary/[date]` day detail · `/calendar` · `/us` Our Little Universe ·
  `/profile`. `/comfort` still a placeholder.
- **Note visibility + WhatsApp notifications (done, migrations 0003/0004).**
  `daily_activities.visibility` ('shared'|'private'): author sees everything
  (own + partner's) via `has_role`; keeper sees own always and author's entries
  only when shared. Author-only toggle in the `/today` composer. Saving a daily
  rating notifies the partner over WhatsApp (bidirectional) via the Fonnte
  gateway (`lib/notify/*`, `FONNTE_TOKEN`), capped at 2/day per person
  (`daily_ratings.notify_count`); best-effort, never blocks the save.
- **Partner timeline + voice notes (done, migration 0005).** Diary/Calendar/day
  detail have an "Aku / Dia" toggle (`?who=partner`) to view the partner's
  timeline (RLS-filtered); partner content is read-only. Voice notes: `media`
  gains type `'audio'` and a `rating_id` parent, recorded in-browser via
  MediaRecorder (`components/media/voice-recorder.tsx`), attachable to a daily
  activity and to a daily rating's story; played back with a signed URL.
- **Shared albums (done, migration 0006).** `/album` — many named albums
  (`albums` table); BOTH members create albums and upload photos/videos, and
  BOTH can delete any item or album (destructive deletes of the partner's files
  run via the admin client). `media` gains an `album_id` parent. Grid + lightbox
  viewer; uploads reuse the client compress+upload path.
- **Direct letters — bidirectional (done, migration 0009).** Separate from the
  auto-drip Daily Letter: `direct_letters` (`sender_id`/`recipient_id`, title,
  body, sealed→opened) lets EITHER member write a letter on the spot to their
  partner — so the keeper can write to the author, not only receive. RLS: both
  read (`is_member`), you send only AS yourself to the other member, only the
  recipient opens, sender may delete own. On `/letter`: a received inbox (sealed
  envelopes, tap to open) + a compose box addressed to the partner. Sending fires
  a best-effort WhatsApp heads-up (`lib/notify/letter.ts`), never blocks the send.
  Each direct letter can carry an optional **song** (Instagram-notes style): the
  sender pastes a Spotify track link (`song_track_id`/`song_title`/`song_image`
  columns in 0009), and the opened letter renders the official Spotify embed
  player. No API key — track id parsed via `lib/spotify.ts`, title/cover fetched
  best-effort from Spotify oEmbed at send time. The CSP allows `frame-src
  https:`, so the embed iframe loads.
  The composer (`letter-composer.tsx`) can send **a sequence of letters at once**
  (add/remove/reorder, ≤10, each with its own one song) via `sendLetterSequence`.
  A 2+ sequence shares a `batch_id` with per-letter `sort_index` (0009); a single
  letter has `batch_id = null`. **Sequential unlock**: the recipient's inbox keeps
  letter N locked until letter N-1 is opened (computed in `page.tsx` from the
  batch grouping; presentational gating — opening revalidates `/letter` to unlock
  the next). Inbox orders by `created_at desc, sort_index asc` so a sequence reads
  top→bottom 1→N with the newest send on top.
- **Our Soundtrack (done, no DB/migration).** `/soundtrack` — a full-screen,
  config-driven journey through 24 curated songs, each carrying a hand-written
  message from the author. All content lives in `app/(app)/soundtrack/
  soundtrack-config.ts` (title/artist/`youtubeId`/`startSeconds`/`cover`/
  `message[]`); song count auto-derives from the array. Client component
  (`soundtrack.tsx`) uses the official **YouTube IFrame Player API** (loaded once,
  hidden audio-only player) for a real now-playing card: synced progress bar +
  time, play/pause, click-to-seek; cover falls back to the YT thumbnail. Progress
  hearts, resume via `localStorage` (`soundtrack:progress`), prev/next. The last
  song's music carries into a short closing screen → **Back to our space ♡**;
  deliberately does NOT link to `/bloom` (keeps that surprise separate). In the
  nav as "Songs".
- **Someday, With You (done, no DB/migration).** `/someday` — a slow, page-by-page
  cinematic journey about memories that *haven't happened yet* (tagline "Some
  memories haven't happened yet"). Deliberately **photo-less**: built entirely
  from typography, motion, and abstract line art. Like `/bloom`, it's a
  discoverable surprise and is **NOT in the nav** (reached by opening `/someday`).
  All copy lives in `app/(app)/someday/someday-config.ts`; the client component
  (`someday.tsx`) renders a sequence of "scenes" — opening → chapters → ending —
  cross-fading with `motion`, over floating particles + a warm glow. Chapter
  `kind`s: `prose` (tap-to-reveal beats, optional `art:"two-cups"` line
  illustration + `mood:"intimate"` for the hidden reassurance chapter), `cards`
  (tap prompt cards to reveal replies), `polaroid` (an intentionally empty frame,
  "Keep this empty ♡"), `checklist` (a "someday list" that stays unchecked). The
  ending darkens as it reveals a staggered someday-list, an epigraph, then
  replay / back. Optional ambient music via a hidden YouTube iframe (bloom-style
  `song.youtubeId`, mounted after "Begin" so autoplay works; `""` = no music,
  the default). Progress dots + a back-one-step arrow; full `useReducedMotion`
  support. **"Building Our Someday" visual layer** (`someday-art.tsx`, line-art
  only, no photos): a persistent bottom sketch that *grows* each chapter (one dot
  → two dots meeting → table/chairs → a window → a camera → plants → a warm
  lamp), a camera-click white flash on the empty-polaroid chapter, and at the
  ending all of it resolves into a small lit **house** (dusk sky, glowing window,
  path, swaying plants, two tiny figures, gentle zoom-out) — echoing the song
  "Kita Usahakan Rumah Itu". Purely additive: chapter flow/text unchanged.
- **The Road That Made Me (done, no DB/migration).** `/road` — a cinematic
  night→dawn journey in THREE acts about the author's own past: the things he
  lost, let go, and the road he's still walking. Like `/someday` & `/bloom` it's
  a discoverable surprise, **NOT in the nav** (reached by opening `/road`). All
  copy lives in `app/(app)/road/road-config.ts`; the client component
  (`road.tsx`) renders opening → act cards → chapters → a final **question** →
  one of two endings, cross-fading with `motion`. **One song per act, switched
  automatically** (config `acts[].song.youtubeId`, hidden looping YouTube iframe
  remounted by act, mute persisted via `&mute=`): Act I *Sesi Potret* (Enau ft.
  Ari Lesmana), Act II *Bunga Terakhir* (Romeo), Act III *Kita Usahakan Rumah
  Itu* (Sal Priadi); the Act II card is deliberately `silent` for a hush. A
  three-layer sky (night/heavy/dawn) cross-fades by act so the mood literally
  warms from night to morning; palette is explicit light-on-dark (not theme
  tokens) since it renders on its own dark backdrop. Line-art only, no photos
  (`road-art.tsx`): per-chapter motifs (a spark, two fires with one dimming, a
  form, train rails + city lights, a white cloth, ascending steps, an open road,
  two dots, a sunrise) + an intentionally empty graduation polaroid. The final
  question ("apakah kamu masih ingin berjalan bersamaku?") offers **two choices**
  — *tetap berjalan* → a warm ending where a small **home builds** stage by stage
  (chairs → table → plants → house → lamp on), or *butuh waktu* → a gentle,
  no-pressure ending that still offers to reconsider. Full `useReducedMotion`
  support; progress dots + back-one-step arrow.
- **How Today Felt — coloring (done, migration 0010).** An extension of the
  daily rating on `/today`: the rating save flow is unchanged (rating + message
  + WhatsApp), but on success it shows a "Your day is saved ♡" prompt offering
  **Selesai** or **🎨 Gambarkan Hariku**. Colouring opens an inline canvas
  (`how-today-felt.tsx`) — a *random* line-art scene (there's no literal mapping
  from the score) that the user taps to fill with a 14-colour palette
  (fill/undo/redo/reset/eraser/🎲 ganti gambar), then previews as a little
  "A Little Piece of Today" memory card and taps **Simpan ke Diary**. Stored as
  **vector data, not an image**: `daily_coloring` (0010) holds `template_id` +
  a `fills` jsonb region→colour map (one per rating, `uq_coloring_per_rating`;
  RLS mirrors `daily_ratings` — members read, owner writes). Scenes + palette
  live in `app/(app)/today/coloring-config.ts`; the shared renderer
  `components/coloring/coloring-svg.tsx` (`currentColor` strokes, theme-aware) is
  reused interactively and read-only on `/today` and the diary day page
  (`lib/coloring.ts` reads it). **Colouring never sends WhatsApp** — only the
  rating save does. **Share to story**: after saving (and on the diary day
  page) a "📤 Bagikan ke story" button (`components/coloring/
  coloring-share-button.tsx`) renders the memory card as a 1080×1920 PNG on a
  canvas (`components/coloring/share-card.ts`, fixed warm light palette +
  next/font families) and hands it to `navigator.share` with the file — on a
  phone that surfaces IG Story / WA Status; desktops without file share get a
  download instead.
- **Meanwhile… (done, migration 0011).** `/meanwhile` — a little space to visit
  while the other is busy living their own life. Home card adapts to the
  partner's **manual away status** (`away_status`: working/playing/outside/
  sleeping/busy; set on /meanwhile, NO live tracking ever). Each visit draws
  ONE random **Moment** from a config pool (`meanwhile-config.ts`): 💭 tiny
  question · 🎲 pick one · 📸 tiny photo (storage `…/meanwhile/`, key kept in
  payload — not the `media` table) · 🎧 Spotify song (oEmbed like letters) ·
  🎨 little creation (reuses coloring templates) · 🫶 from-me (rare, ✏️ author-
  edited config) · ✉️ micro-letter (very rare) · 🧩 memory/find-the-heart/
  reaction · 🌱 slow down (10s countdown) · 😈 silly. Rules: skip is always
  free ("Not feeling it →"), ONE moment per visit (localStorage-gated soft
  gate), keeping is optional, sharing is manual ("Send to partner" =
  `shared` flag, RLS lets the partner read only shared rows), and NOTHING
  notifies (no WhatsApp here by design). Kept moments live in
  `meanwhile_moments` (payload jsonb per category) and show in
  `/meanwhile/archive` grouped by day with emotional milestone copy at
  7/10/25 ("little collection"). Client experience in `meanwhile.tsx`
  (motion, typewriter title, floating dust, full reduced-motion support).
- **Our Little Flame (done, migration 0012).** Presence streak: a flame day =
  BOTH members opened the app that calendar day (own profile timezone).
  Presence recorded by `recordPresence` in the authed layout on any page view
  (`presence_days`, insert-only) — deliberately NO forced midnight logout and
  no activity requirement: opening the app *is* showing up. Streak math is
  pure + unit-tested (`lib/flame-logic.ts` + `.test.ts`), computed on read
  from presence rows — statuses lit / waiting ("🕯️ waiting for one more") /
  quiet / out, plus derived run history (never deleted). **Flame Recovery**:
  a one-day gap can be patched via `flame_recoveries` (unique per space+day,
  either member, max 5 per calendar month) — a deliberate button ("Restore
  Flame" / "Let it rest"), never automatic. The flame **evolves visually** by
  tier (`flame-config.ts`: First Spark → … → Eternal Flame; scale/colors/
  glow/particles/sparkles) via `components/flame/flame.tsx` (CSS teardrop
  layers + motion, reduced-motion safe). `/flame`: big flame, month calendar
  (🔥 days, 🕯️ bridged), milestones (1/3/10/30/50/100/150/200/365, each with
  its own line) with **story share cards** (canvas 1080×1920, both avatars +
  quote, `share-flame-card.ts`, navigator.share → IG/WA), history, recovery
  count. Profile revamped: photo (upload/replace/remove, centre-square crop +
  resize client-side to `…/avatar/`, used on profile/flame/share card), name +
  "nickname", flame summary card → View Streak, editable name/nickname/
  birthday (`edit-profile.tsx`). Tone rule: never guilt, no countdowns —
  "We both showed up today." **Milestone popup**: opening Home when a
  milestone was newly reached shows a one-time (per device, localStorage
  `flame:celebrated:*`) full-screen celebration (`components/flame/
  milestone-celebration.tsx`: flame + DAY N + both photos + quote + manual
  Share-to-story); only the highest un-celebrated milestone shows, then all
  below are marked seen. **Avatar adjuster**: the profile photo opens an
  IG-style crop modal (pan by drag + zoom slider in a circular viewport,
  canvas-exported square) before upload.
- **A Little Photo Booth (done, migrations 0013 + 0014 — run both in the SQL
  editor).** `/photobooth` — "Two people. One little frame." Entry card on
  Home (not in the nav). Mode is chosen FIRST (Just Me / Both of Us), then the
  frame is picked **live**: the camera shows through the chosen frame's photo
  window with a thumbnail carousel underneath (`booth-stage.tsx`, the shared
  stage for both modes). **Frames are real image templates** (29 of them,
  `public/photobooth/frames/*.webp`, ~4 MB): curated from the user's
  frame-photobooth pack, their photo windows punched TRANSPARENT offline
  (scratchpad sharp tooling — flat-region detection + small-hole fill), so
  photos render BEHIND the template: tilted polaroids / curved TV screens clip
  themselves and decorations overlapping a window stay on top. Normalized slot
  bboxes live in `photobooth-config.ts` (`BOOTH_TEMPLATES`, 1–4 slots each);
  `compose-strip.ts` exports the strip at template aspect, 1920px tall.
  **👤 Just Me** is fully client-side (no DB): shoot each window in turn
  (3-2-1 countdown, mirrored, optional 🎲 pose prompt), tap a filled window to
  retake, ✨ compose → reveal → result. **♡ Both of Us** (session row id IS the
  invite link `/photobooth/session/{id}`; RLS `is_member`; signed-out partner
  round-trips via `/sign-in?next=…`): waiting → join → lobby ("You're both
  here ♡" — frame picked together on the live stage, either member; shot_count
  follows the template, migration 0014 relaxes the old (1,4) check) → **slots
  alternate creator⇄partner top-to-bottom**, each shoots their own windows on
  their own camera (uploads to `…/photobooth/{session}/`, one row per
  (member, shot) in `photobooth_photos`), partner windows show 🤫 until the
  shared reveal; sync is plain polling (2.5s `getBoothState`), no realtime.
  Unjoined sessions expire after 24h. 1-slot templates are solo-only
  (`DUO_TEMPLATES` filter). Result actions: ↓ Download · ♡ Save (album
  "My Photobooth"/"Our Photobooth" via `ensureBoothAlbum` + `addAlbumMedia`) ·
  ↗ Share (navigator.share → IG Story / WA Status, download fallback). Flame
  milestone celebration links to `/photobooth` ("A little milestone deserves a
  little memory"). **Photo source: camera OR gallery.** The stage has a
  📸 Kamera / 🖼️ Galeri toggle (`BoothSource` in `booth-stage.tsx`); in gallery
  mode no camera is requested at all — the empty window becomes a "＋ pilih
  foto" target and a hidden `<input type="file" accept="image/*" multiple>`
  fills it. Picked files are decoded with `createImageBitmap(…,
  {imageOrientation:"from-image"})` (EXIF-safe) and kept as a ≤2000px "working"
  image, un-mirrored, so both sources feed the same composer.
  **IG-story-style adjuster**: a picked photo lands in its window as a live
  pan/zoom — drag to move, two-finger pinch, mouse wheel (native non-passive
  listener; React's `onWheel` is passive) or a zoom slider, all rendered inside
  the real frame so it's WYSIWYG. Zoom is clamped to [1, 4] where 1 exactly
  covers the window, and the offset is clamped so a window can never show a
  gap. The maths is pure + unit-tested in `lib/booth-adjust.ts` (+ `.test.ts`);
  the component only turns pointer events into calls on it and works in the
  window's own export-pixel space (`slotOut`), bridged to screen px by one
  ResizeObserver on the stage. Keep bakes exactly what's shown. Picking several
  photos at once fills the remaining own windows cover-fitted; the stage holds
  each original (per frame) so tapping a window re-opens its adjuster with the
  last pan/zoom restored. Entry has a third card 🖼️ **From My Gallery**
  (= solo booth with `initialSource="upload"`); the duo shooting stage gets the
  toggle too, and a camera error now offers "🖼️ Pakai galeri". No WhatsApp
  anywhere in the booth — invites are shared by hand. Frame tooling lives in the session scratchpad (detect-slots.mjs /
  build-frames.mjs) — regenerate configs from new template JPGs if more frames
  are ever added.
- **Little Things To Do (done, migration 0015 — run it in the SQL editor).**
  `/tasks` — "So you don't have to keep everything in your head." PR, deadlines,
  errands, janji, hal kecil yang takut kelupaan. `tasks` (due_date + optional
  due_time, `assigned_to` null = BOTH of us, `started_at` = ◐ in progress,
  `repeat_kind`, `notify_whatsapp`), `task_completions` (one row per member —
  a solo thing is done when its assignee ticks it, a shared one only when BOTH
  do, so "Fajar ○ / Dia ✓" is readable), `task_reminders` (several per task:
  on the day / 1–2 days / 1 week before / custom, each with its own time;
  `remind_at` pinned to the owner's wall clock via `zonedDateTimeToUTC`). RLS:
  both members read/add/edit/delete the list (either may write a task FOR the
  other), but you can only ever tick your OWN box. Status is derived, never
  stored — pure + unit-tested in `lib/tasks/logic.ts` (+ `.test.ts`): upcoming /
  in-progress / completed / overdue, grouped TODAY · TOMORROW · THIS WEEK ·
  LATER · COMPLETED with overdue kept at the top (nothing is ever auto-deleted).
  **Quick Add** parses "PR matematika besok jam 8" offline — no AI — in
  `lib/tasks/parse.ts` (+ `.test.ts`: besok/lusa/weekday names/tanggal 30
  september/30-9/ISO, jam 8 vs jam 8 malam, filler stripping, emoji guess); it
  only ever pre-fills the form, the user confirms. **Reminders**: in-app nudges
  are derived from `remind_at` (showing one never consumes it) and surface in
  the 🔔 **reminder center** `/notifications` (task nudges + sealed letters +
  a waiting flame, with "oke ♡" to dismiss a nudge), badge in the app header.
  WhatsApp is **opt-in per task** (`notify_whatsapp`) and deliberately gentle
  (`lib/notify/task.ts` — "Sedikit pengingat dari space kita ♡", never a
  🚨 deadline alarm); assigning a task to the partner also sends a heads-up.
  There's no always-on worker, so `lib/tasks/dispatch.ts` runs from two places —
  the authed layout via `after()` whenever either of you opens the app, and
  `/api/cron/reminders` (guarded by `CRON_SECRET`, wired in `vercel.json` at
  01:00 UTC daily; Hobby allows one run/day, raise to hourly on Pro). Each
  reminder is **claimed** (`update … where sent_at is null` returning rows)
  before sending, so it can never go out twice; `sent_at` means only "the
  WhatsApp went out". Entry is the Home card (📝 Little Things → what's coming);
  a day with little things shows 📝 on `/calendar` and opens `/tasks?date=…`.
  Repeating things spawn the next occurrence when fully done, keeping history.
  Integration test: `node --env-file=.env.local scripts/test-tasks.mjs`.
- **Watch Together (done, migration 0016 — run it in the SQL editor).**
  `/watch` — "Bring something to watch. We'll watch it together." One room, one
  watching, two people, plus mic + chat. Home card adapts: no room → the
  three-line invitation; a live room → "{partner} is waiting for you. ♡" /
  "Kembali ke room". Not in the nav. Routes exactly as planned: `/watch` landing
  · `/watch/create` · `/watch/join/[token]` · `/watch/room/[roomId]` ·
  `/watch/history` · `/watch/[watchId]` (the last is a dynamic segment that
  Next resolves *after* the static ones; it 404s on anything that isn't a uuid).
  **Sources — YouTube is only one door** (`lib/watch/source.ts`, pure +
  unit-tested): `youtube` (IFrame Player API → genuinely synced), `file` (a
  direct video URL in `<video>` → genuinely synced), `embed` (someone else's
  page in an iframe → NOT controllable, so the room counts you in and says so
  instead of faking it). "Check video" (`checkWatchSource`) fetches the URL
  server-side, reads `content-type`, then `X-Frame-Options` / CSP
  `frame-ancestors` via `framingVerdict` and **takes no for an answer** — we
  never strip or work around a site's protection; a refusal becomes "⚠️ Can't
  play this video here". Titles/posters come from YouTube oEmbed or the page's
  own `og:` tags (best-effort, capped at 64KB of HTML).
  **The shared clock** is one claim on `watch_rooms` — `is_playing` +
  `position_seconds` + `position_at` ("we were at 12:43 as of then") — so a
  reload or a late join derives the present instead of waiting to be told.
  Maths is pure + unit-tested in `lib/watch/sync.ts` (+ `.test.ts`):
  `expectedPosition`, `shouldResync` (1.5s tolerance — below that a seek is
  more jarring than the drift), `claimAt`, `minutesTogether`. Transport is
  **Supabase Realtime** (the first use of it in this app — everything else
  polls): broadcast for play/pause/seek/chat/reactions/countdown + the WebRTC
  handshake, presence for watching / stepped away / on mic / speaking. The row
  is the durable truth and a 6s poll is the safety net; the host re-states its
  position every 5s (DB write only every 20s). Programmatic follows are guarded
  by a `suppressUntil` window so following a pause can't echo back as a new one.
  Room status only ever moves forward (`STATUS_RANK`), so a slow poll can't drag
  the room back to the lobby.
  **Voice** (`use-voice.ts`) is plain one-to-one WebRTC signalled over the same
  channel; the host always makes the offer. Public STUN only, no TURN — a
  hostile NAT can defeat it and the room says so rather than leaving a dead mic
  lit. Mic is OFF on arrival, never recorded, never stored. The speaking ring
  comes from a local RMS meter (rises instantly, falls slowly).
  **Lobby ready-ticks are load-bearing**, not decoration: each person's tap is
  the user gesture browsers require before audio may autoplay, so "Start
  watching" can actually start on both sides. Then 3 → 2 → 1 → PLAY, and the
  host publishes the play claim when it lands (`startWatching` deliberately
  leaves the row paused at 0, so a reload mid-countdown doesn't land 3s in).
  Other touches: 🎧 Quiet Watch (mic off, chat hidden, reactions kept),
  🍿 Snack break after a 45s pause, auto-pause when the partner steps away
  ("nobody gets left behind"), 💬 Little Chat persisted in `watch_messages`
  (optimistic send, reply, video timestamp) — a panel on desktop, a drawer on
  a phone. **Nothing here notifies** — no WhatsApp anywhere in Watch Together;
  invites are shared by hand, exactly like the photobooth.
  **Privacy:** no public rooms; the room id *is* the invite token; RLS is
  `is_member(space_id)` on all four tables, and you may only ever write chat or
  reactions AS yourself. The Realtime channel `watch:{roomId}` is opened as a
  **private** channel, gated by the `watch_rooms_realtime` policy on
  `realtime.messages` in 0016 (join `watch:<id>` only if you're a member of
  that room's space). That policy is a plain statement, NOT wrapped in an
  exception handler — an early version guarded it, which swallowed a real
  failure and reported success while the privacy boundary was off; it must fail
  loudly instead. At runtime the client still falls back once to a public
  channel on the same unguessable topic rather than breaking a room, logging a
  warning that names the migration. Unjoined rooms expire after 24h (checked in
  the actions, no cron). **Saving is optional**: "That's a wrap" offers a note,
  and `watch_memories` (one per room, `uq_watch_memory_per_room`, so both
  pressing Save edits one card) keeps title/minutes/💬/❤️ + the line. Counts are
  re-read from the tables, never trusted from the screen that pressed the
  button. A memory survives its room (`on delete set null`); it shows on
  `/watch/[watchId]`, in `/watch/history` ("Things We Watched"), and as a
  compact strip on `/us`.
  Integration test: `node --env-file=.env.local scripts/test-watch.mjs`.
  Note: `lib/youtube.ts` now owns the `window.YT` types + the one-time API
  loader — `/soundtrack` was refactored to import from it so the global is
  declared in exactly one place.
- **Sejauh Ini, Kita (done, migration 0017 — run it in the SQL editor).**
  `/journey` — "A story of how two people became “us”." A full-screen cinematic
  journey (like `/road`/`/someday`, explicit night palette, `motion`, full
  reduced-motion support) with the song *Kita Lewati Berdua* (Overnight) as its
  soul: one hidden YouTube IFrame API player that fades in on "Mulai
  perjalanan", is NOT looped, pauses while a Spotify/voice preview plays, and
  when it ends the last screen says "lagunya sudah selesai. jalannya belum."
  Flow: opening (two dots, two worlds, meeting on one road) → 01 When We Found
  Each Other (config `FIRSTS` + derived first day/first letter) → 02 Somewhere
  Along The Way (first-of-each-kind stones) → 03 Little Things We Did (the whole
  road, grouped by month, tap a stone → preview sheet with "Open →" into the
  real feature) → 04 The Days That Were Not Easy (rain, grey sky, optional
  hand-picked `HARD_DAYS` — never auto from chats) → 05 Even From Far Away
  (split road + counts of the ways we stayed present) → 06 We Know Each Other A
  Little Better Now (Things I Know About You) → "Wait. Look how far we've
  come." (road zooms out, numbers count up — not achievements, zeros hidden)
  → NOW ("This is us.") → the road ahead (empty dashed road, "let's keep
  going. ♡"). **The road is never stored**: `lib/journey/queries.ts` derives
  every footprint on read from the tables that own it (direct letters — a
  sequence = one stone, sealed ones keep their secret; first opened daily
  letter; our_memories; completed duo photobooth sessions; watch_memories;
  albums; first voice note / rating / coloring; SHARED meanwhile moments + songs;
  flame milestones re-derived from presence + bridges; first presence day = 🌱),
  so it grows by itself. Pure + unit-tested in `lib/journey/logic.ts`
  (`buildRoad`, `FIRST_ONLY` kinds, `groupLetters`, `flameMilestoneDates`,
  `daysTogether`, `journeyStats`). Only two things get tables (0017):
  `journey_notes` — **Presence Notes** ("🌙 Fajar left something here") left at
  a stop, found by the partner when they reach it; `journey_knowings` — written
  BY you ABOUT your partner (RLS + check forbid writing about yourself or as
  someone else). Neither ever notifies. Without 0017 the page still renders,
  just with the composers hidden (`writable=false`). All copy, the song, the
  `STARTED_ON` date and `FIRSTS` (✏️ fill them in — empty ones are hidden) live
  in `app/(app)/journey/journey-config.ts`. Home card shows the tip of the road
  + "N jejak · N hari · +N minggu ini". Not in the nav.
  Integration test: `node --env-file=.env.local scripts/test-journey.mjs`.
  **Cerita awal kita (no DB).** Right after chapter 01 the journey rewinds
  through the real early chats: Bagian I Instagram (@shegitta_) → Bagian II
  the second account (@hierre.re) → Bagian III WhatsApp → First Call. All
  content in `story-config.ts` (`STORY_ACTS`, `STORY_MOMENTS`: before-lines →
  verbatim chat bubbles → after-lines; `{gap:true}` marks snippets whose order
  isn't known; phone numbers banned by `story-config.test.ts`). Rendered by
  `story.tsx` with primitives shared via `journey-ui.tsx`. `journey.tsx` now
  builds a `SCENES` list (not index constants); "Look how far we've come" gains
  a story recap step, and a new **reel** scene (lines → video → "And this isn't
  the end… let's keep walking ♡") sits before NOW; the song pauses while the
  video plays. Photos/video live in PRIVATE Storage at
  `{space_id}/journey-story/` (signed in `page.tsx`), uploaded with
  `node --env-file=.env.local scripts/upload-journey-story.mjs <folder>`;
  missing media degrades gracefully (photo placeholder, video skipped).
- **If I Could Hold Your Feelings / "Hold" (done, migration 0018 — run it in
  the SQL editor).** `/hold` — "Let me be here with you." Either member opens a
  small space for the other: feeling (6 → 4 objects: cloud/star/heart/moon,
  `lib/hold/logic.ts` `objectFor`) + intensity 1–4 + need (stay/loved/space/
  vent) + optional context + timing → review → send (`/hold/new`, draft +
  client_key in sessionStorage so retries are idempotent). The partner opens
  `/hold/[id]` ("Let Me Hold It") and answers with ONE gesture per round (Stay
  Beside Me / Give Me Warmth + wrap·glow·hand / I'm Listening / Gentle Space;
  best-fit first via `orderedActions`, "listening" never offered — and DB-
  refused — when they asked for space) + optional message (presets are only a
  start). Sender then picks "what do you need now?": less_alone / quiet → closed,
  longer → `continued`, next round, need may change, optional follow-up.
  Statuses pending→opened→responded→continued→closed|expired (3 days unanswered,
  derived on read by `effectiveStatus` + settled lazily by `hold_tidy`, no
  cron, no countdown on screen). **Privacy by table, not column**: shared
  context/intensity live on `hold_sessions`; anything kept private lives in
  `hold_private` (RLS owner-only) so the partner physically can't select it.
  **No insert/update RLS at all** — every write is a security-definer function
  (`hold_create/open/respond/after/close/set_kept/tidy`) that row-locks, checks
  sender vs recipient + state, and dedupes via `client_key` + unique (session,
  round, kind). Retention: a session not kept is scrubbed of its words on close
  (`hold_scrub`) and its shell deleted 7 days later; Past Holds (`/hold/past`)
  shows only kept ones, compact (date/object/gesture/status); only the sender
  may release or delete (gone for both). Visuals: `components/hold/
  feeling-object.tsx` (SVG + motion, reduced-motion safe, own night palette).
  Notifications are generic only ("Ada ruang kecil yang menunggumu di Hold."):
  WhatsApp once per session and only for timing "soon", claimed via
  `notified_at`; sender gets one "seseorang sudah hadir" per gesture except
  Gentle Space; per-person off switch `profiles.notif_prefs.hold_whatsapp`.
  🔔 center + badge list waiting holds without details. Home card + a link from
  Comfort Room. Integration test: `node --env-file=.env.local
  scripts/test-hold.mjs`.
- **stay, my love. ♡ (done, migration 0020 — run it in the SQL editor).**
  `/stay` — "You don't have to explain everything. You can just come here, get
  comfortable, and let me leave a little love for you." Replaced Little Care
  (0019 was retired: 0020 drops its tables/functions; the code is gone). NOT a
  health feature — nothing asks how you feel. Each person has their own small
  illustrated bedroom (one 400×500 SVG in `components/stay/room-scene.tsx`:
  fairy lights, window rain/night/morning with swaying curtains, shelf,
  bedside table + lamp + the "I'm here" jar + a gift cubby, bed, blanket that
  morphs folded⇄tucked, a little character idle/sitting/lying, teddy bear on a
  pouf), with real HTML buttons laid over every touchable object (a11y/touch).
  Room behaviour is a pure, tested state machine (`lib/stay/room.ts`):
  interactions only move forward (bed while lying → a line, not a restart),
  `chipsFor` offers next steps under the room; lines live in `stay-config.ts`
  (English, lowercase; functional UI stays Indonesian). Cinematic opening
  ("hey, love." → "come in ♡", shorter on return via `stay_rooms.
  intro_seen_at`); **"you can rest here."** dims, settles (lying, tucked, bear
  beside, lamp warm), shows lines tap-to-advance, ends with the newest
  **comfort message** from the partner, then stay / leave a note / go —
  skippable + replayable. **Gifts** (`stay_gifts`): note (≤1000), voice
  (reuses `VoiceRecorder`; private Storage `{space}/{sender}/stay/…`, signed
  URLs, `VoicePlayer`), object (flower/heart/star/crane/moon + ≤140 line),
  comfort (≤300). Left via `/stay/leave` (`gift-creator.tsx`: drafts in
  localStorage, unsent recording guarded by beforeunload, upload is undone if
  the insert fails; list of sent gifts with opened/put-away status, edit,
  take back). Bedside table shows the newest 4 (unopened first,
  `arrangeTable`), the rest live in "the little box". RLS: insert only AS
  yourself TO your partner with audio in your own folder; after delivery only
  security-definer `stay_open` / `stay_put_away` (recipient) and `stay_edit`
  (sender, never voice); delete = sender takes it back. **Presence** is real,
  never faked: private Realtime channel `stay:<space id>` (policy in 0020,
  `use-stay-channel.ts`) — the jar glows pink only while the partner really is
  in their room; tap → a heart floats across; `gift` broadcast makes the other
  room refresh + sparkle. Prefs (`stay_rooms`, owner-only): scene, lamp, show
  character, calm motion. WhatsApp: generic "Ada sesuatu yang ditinggalkan
  untukmu…", at most once per 3h per person (`shouldNotify`, claimed via
  `notified_at`), opt-out `notif_prefs.stay_whatsapp`. Home card + one 🔔
  notice + Comfort Room link. No ambient audio (no assets). Integration test:
  `node --env-file=.env.local scripts/test-stay.mjs`.
- **her little moon. ♡ (done, migration 0021 — run it in the SQL editor).**
  `/moon` — her private cycle space. Role-split: the **keeper** gets the
  tracker (tabs Hari ini · Kalender · Check-in · Insight · Pengaturan); for the
  **author** `/moon` is ONLY the partner view and sub-routes redirect. Cycle
  maths is pure + tested (`lib/moon/cycle.ts`): averages from HER last ≤6
  plausible cycles (15–90 days; others shown grey, excluded) — no 28-day
  default, no prediction until 2 logged starts; confidence low/limited/varied/
  steady widens the window; late = "N hari lewat dari perkiraan", never a
  stacked guess; `periodProblem` validates future/order/length/overlap
  (+ DB trigger `moon_overlap`, one ongoing via partial unique index); dates
  are her profile timezone (`localDateISO`). Check-in (`checkin-form.tsx`):
  all-optional chips (cramps 1–3, headache, nausea, vomiting, fatigue, mood,
  energy, flow, private note), upsert per day, edit/delete; strong cramps /
  vomiting → a proportional "consider medical help" note (never a cause);
  repeated vomiting → firmer note on Hari ini. Insights (`lib/moon/insights.ts`)
  only above thresholds (≥5 check-ins, ≥3 per comparison side), CSS bar lists.
  **Privacy (the core):** `moon_periods` / `moon_checkins` / `moon_share` /
  `moon_reminders` are OWNER-ONLY RLS — the partner gets 0 rows via the API.
  He sees only (a) `moon_care_requests` she deliberately sends (6 needs, he
  can ack "I'm on it ♡", she closes or withdraws) — responses reuse Direct
  Letters (+ Spotify) and stay gifts, no new messaging; and (b)
  `moon_partner_view()` (security definer) which reads `moon_share` LIVE:
  share_phase → period dates (→ "sedang menstruasi"/"sekitar …"),
  share_symptoms → today's symptom flags only (never note/mood/flow/energy),
  partner_heads_up → an in-app nudge for him the day before/of the expected
  start. Everything off → returns null and his side shows no hint at all
  (his Home card only appears for an active request / heads-up). **Reminders**
  (`lib/moon/reminders.ts`): her own, in-app in 🔔 from their time until "oke
  ♡" (check-in kind clears when she checks in); optional WhatsApp with ONE
  generic text (no period words — unit-tested), dispatched via the authed
  layout `after()` + the daily cron (`lib/moon/dispatch.ts`, claimed per
  local day via `sent_on`, skipped when >6h stale) — the UI says it's
  "around" the time. Integration test (synthetic 2020 dates, restores her
  real share settings): `node --env-file=.env.local scripts/test-moon.mjs`.
- **little words. ♡ (done, migration 0022 — run it in the SQL editor; set
  `GEMINI_API_KEY` in `.env.local` + Vercel).** `/words` — "A little space
  for everything we cannot always say." A private literary space: **The Muse**
  (`/words/muse`: idea → 1–3 genuinely different alternatives; form+style,
  theme/custom theme, genre, mood, depth 1–5, length, language, POV,
  explicitness, optional reference + short explanation), **The Rewrite**
  (`/words/rewrite[?work=]`: 10 transformations + 10 refinement elements,
  depth, keep-structure, extra instruction; **Preserve My Meaning** is always on;
  Compare Versions = word diff `diffWords` side-by-side, up to 6 attempts as
  v1…v6, "Sunting / gabungkan" to merge by hand; **Rewrite Selected Sentence**
  via `components/words/selection-refiner.tsx`, spliced back in place),
  **Explain the Words** (meaning, techniques, diction, symbols, subtext,
  structure, strongest lines) on any piece, **The Library** (`/words/library`:
  All/Poetry/Prose/Letters/Quotes/For You/Favorites/Drafts, client-side search
  + filters by form/genre/author/month, sort newest/oldest/favorites —
  `filterLibrary`), **Lines I Love** (`/words/lines`: select text in a reader →
  ♡ keep it; searchable; → card), **The Canvas** (`/words/canvas?work|delivery|
  line=[&text=]`: one renderer `components/words/card-render.ts` draws preview
  AND export so it's WYSIWYG; 9 procedural seeded backgrounds + custom
  colour/photo (local only), 5 typefaces (Fraunces, Cormorant Garamond,
  Caveat, Instrument Sans, Playfair — the two extra fonts load only in
  `words/layout.tsx`), size/colour/accent/align/letter+line spacing/B/I/U,
  drag-to-position, tap words to accent them, signature (name/pen name/
  initials/drawn pad), PNG 9:16·1:1·4:5·custom, share sheet or download), and
  **To You** (`/words/to-you`: send from the work editor with an intro, an
  optional **Open when…** label and an optional unlock date/time — "Open on
  your birthday" pre-fills the partner's next birthday; envelopes the recipient
  opens when THEY choose; read in `/words/to-you/[id]`; favourite, keep a line,
  card, archive, **reply with a work** via `?reply=` through the Muse or a blank
  page; sender can withdraw only while unopened). Work editor `/words/w/[id]`:
  read/write modes, autosave (1.2s debounce + localStorage backup offered back
  if the save never landed), metadata, revisions (snapshot on create / rewrite /
  refine / restore / "Simpan versi", diff + restore), delete.
  **Privacy (the core):** `literary_works` / `literary_revisions` /
  `literary_lines` / `literary_ai_usage` are OWNER-ONLY RLS — a draft or even a
  finished work is never readable by the partner. Sharing happens only via
  `literary_deliveries`, which SNAPSHOT title/content (editing the work never
  rewrites a gift; deleting a work keeps gifts + kept lines, `work_id → null`,
  revisions cascade). Delivery RLS: sender reads always; recipient reads only
  when `unlock_at` is null/past (before that `words_sealed()` reveals only that
  it exists + when); no UPDATE policy — `words_open` / `words_mark` (recipient
  only, refused while locked); insert only AS yourself TO your partner from
  your own work, fresh; reply only to something sent to you; delete only by the
  sender while unopened. **AI** (`lib/words/ai.ts`, server-only, route
  `app/api/words/ai/route.ts` with `maxDuration = 300` + AbortController
  cancel): **Google Gemini** via `@google/genai` (`models.generateContent`,
  model `GEMINI_MODEL` or default `gemini-3.8-flash`, which has a free tier —
  deliberately NOT Claude, so the app runs on the user's own personal key).
  Structured output = `responseMimeType: application/json` +
  `responseJsonSchema` from the zod schema (`z.toJSONSchema`, `$schema`
  stripped), re-validated with zod; `thinkingLevel` HIGH for generate/rewrite,
  MEDIUM for refine/explain/repair; safety stops / blocked prompts → a gentle
  "refusal" message, 429 → "free quota is used up". The system prompt
  (`lib/words/prompts.ts`) carries the brief's Indonesian literary standards,
  techniques, the anti-cliché rules and originality; the writer's text is fenced
  in tags as material, never instructions; ONLY the text in the box is sent
  (never diary/letters/chats). **Quality validation** is real code:
  `lib/words/quality.ts` checks cliché overuse (senja/rembulan/semesta/aksara/
  samudra…, or ones a rewrite *introduced*), stock openers, every alternative
  ending in "aku mencintaimu", repeated phrases, poem-vs-paragraph shape,
  length, POV drift + aku/saya mixing, language mixing, near-identical
  alternatives; any "repair" issue triggers ONE targeted repair call, kept only
  if it scores better. The UI shows the 9 checks (deterministic + the model's
  own review) in `quality-panel.tsx`. Soft cap 80 AI calls / person / 24h
  (`literary_ai_usage`, no text stored). Muse/Rewrite form + results persist in
  localStorage so a failed save or refresh never loses a poem. Nothing here
  sends WhatsApp; the recipient sees a Home card + one 🔔 notice. Pure + tested:
  `lib/words/{logic,quality,prompts}.test.ts`. Integration test (privacy/RLS):
  `node --env-file=.env.local scripts/test-words.mjs`. Not in the nav.
- **the way i adore you. ♡ — Phase 1 (migration 0023 — run it in the SQL
  editor).** `/adore` home · `/adore/reasons` Things I Adore · `/adore/open-when`
  Open When You… · `/adore/eyes` Through My Eyes · `/adore/studio` Author Studio
  (author-only; keeper redirected). ONE table `adore_contents` keyed by
  `content_type` (later phases widen the check, no new tables); categories /
  situations / chapters + reactions live in `adore-config.ts`. Status draft /
  published / archived; "scheduled" is derived (published + future
  `publish_at`, set in the author's timezone). **RLS is the gate**: keeper
  selects only published + due rows; `adore_sealed()` reveals only kind +
  category + when. Keeper has no UPDATE policy — open / favourite / reaction go
  through security-definer `adore_mark`. One shared client reader
  (`adore-reader.tsx`: list → note, prev/next/random, reactions, ☆ save; author
  sees drafts/scheduled as a preview with badges). Content is human-written
  only — no AI here. Nothing notifies. Home card. Not in the nav. Pure + tested
  `lib/adore/logic.ts`; integration test: `node --env-file=.env.local
  scripts/test-adore.mjs`.
  **Phase 2 (migration 0024, run after 0023).** Two more kinds in the same
  table: `thousand` (A Thousand Times, You — `/adore/thousand`, `number`
  assigned by trigger under a per-space advisory lock, unique per space, body
  optional; N/1000 progress + milestones 10…1000 via `milestoneProgress`,
  search + category filter in the reader) and `surprise` (Tonight, I Choose
  You — `/adore/surprise`, category = moment; morning/midnight only preset the
  time, timing IS `publish_at` so RLS does the scheduling, no cron). Any item
  can join the **surprise pool** (`in_pool`, `repeat_allowed`); the
  "I need a little love" button (`surprise-box.tsx` → `drawSurprise`) draws
  over RLS-visible rows with pure `pickSurprise` (unopened first, repeats only
  if allowed, never the same twice in a row, warm default when empty); her
  draw counts as opening. Optional Spotify song (`song_track_id`) on open-when
  + surprises. `/adore/favorites` = "Things I want to read again".
  **Phase 3 (migration 0025, run after 0024).** Six more kinds, same table,
  "more little things" links on `/adore`: `remembered` (`/adore/remember` —
  published = "I remembered this for you", draft = his private note),
  `another_universe` (`/adore/universe`), `reasons_i_stay` (`/adore/stay`),
  `future_wish` (`/adore/future` — `wish_state` someday/planned/in_progress/
  fulfilled + `target_date` + `wish_note`; EITHER member moves it via
  security-definer `adore_wish`, `wish-controls.tsx`; universes can be marked
  fulfilled too), `name_page` (`/adore/name`, `name-page.tsx`, fixed poster
  palettes by category cream/blush/night), `notification` (`/adore/notes`,
  My Favorite Notification: when due it's in her 🔔 via `getAdoreNotices`
  — which also adds one "You have a little something waiting" line for a new
  surprise, never its words; WhatsApp ONLY if she opts in,
  `notif_prefs.adore_whatsapp_per_day` 0–3, default 0, `notif-setting.tsx`;
  `lib/adore/dispatch.ts` from layout `after()` + daily cron, claimed via
  `notified_at`, skipped when >24h stale — pure `adoreWhatsAppDue`).
  **Phase 4 (migration 0026, run after 0025).** Optional photo + voice note
  per item (`photo_path`/`audio_path`/`audio_seconds`, private `media`
  bucket under `{space}/{author}/adore/`, DB check pins the folder; the
  editor compresses + uploads from the browser BEFORE saving and takes the
  upload back if the save fails; replaced/removed/deleted files are removed
  after the row stops pointing at them; shown via `signPaths` only for rows
  the viewer can already read, incl. drawn surprises; `VoicePlayer` from
  stay). Her **reply** per item (`reply_text`/`replied_at`, security-definer
  `adore_reply`, rewrite or clear; `reply-box.tsx`), surfaced in the studio's
  "yang baru dia buka". **All copy is Indonesian** (labels, categories,
  reactions, wish states, status labels in `adore-config.ts`; category KEYS in
  the DB are unchanged) — only the feature name "the way i adore you." stays.
  `/adore` home also shows **baru ditambahkan** (newest readable) and **baru
  dibaca** (her latest opened); items deep-link via `?id=` (`itemHref`),
  which opens the reader straight onto that note (and counts as opening it).
  Not built: recurring/random notifications.
- **Seberapa Kenal Kita? — Phase 1 (migration 0027 — run it in the SQL
  editor).** `/quiz` home (start w/ tone sweet/playful/savage, live game,
  history) · `/quiz/[id]` the game. One live game per space (partial unique
  index); the space IS the room (no codes, no 3rd player possible). Prep: each
  fills 25 questions about themselves (bank in `lib/quiz/config.ts`) + 3 decoys
  each, typed or ✨ suggested by Gemini (`suggestDecoys`, reuses exported
  `callStructured` from `lib/words/ai.ts` with its own system prompt; only
  those Q&A pairs are sent); draft in localStorage; lock = ready, options are
  shuffled ONCE at lock (`option_order`, 0 = real answer); second lock starts
  the game. Play: 25 rounds, no timer, pick locked on send (`quiz_picks` PK),
  round advances when both picked (`update … where round = idx`), reveal shown
  to both, polling 2.5s. **Secrecy:** sheets/picks only via server actions on
  the admin client (RLS: owner reads own sheet, members read game row, picks
  no client policy) — the partner never receives the real answer or correct
  index before the round is revealed. Result: points/%, titles, winner/tie,
  stats, "hal yang belum kamu ketahui", review. Pure + tested
  `lib/quiz/logic.ts`. Nothing notifies. Home card; not in nav.
  **Phase 2 — Funny Punishment (migration 0028).** Columns on `quiz_games`
  (`punish_options`/`punish_choice`/`punish_state` choosing→chosen→approved→
  done). After a non-tie game the first `getQuizState` draws 3 (one sweet /
  funny / savage) from the hand-written `PUNISHMENTS` pool (no AI —
  `drawPunishments`, avoids the last set); loser picks, winner approves or
  asks for others, either may 🎲 swap any time before done, loser marks done.
  `punishAction` enforces who may do what. Without 0028 the card just hides.
  Not built yet (Phase 3): badges, surprise questions, memory cards.
- **Roll the Love Dice (done, migration 0029 — run it in the SQL editor).**
  `/dice` home (intro + mode setup Soft/Romantic/Deep/Chaos + live game link +
  stats) · `/dice/[id]` lobby → game → ended · `/dice/memories` Our Dice
  Memories · `/dice/custom` custom challenges. Two players take turns; no
  score, skip is always free. One live game per space (partial unique index);
  lobby = `dice_players` (joined/ready/heartbeat `seen_at`, online = <12s);
  second "ready" starts it with a random first player. Roll is decided on the
  server with `crypto.randomInt` (`faceFrom`, fair 1/6); 1-in-8 rolls is a
  wild card (Switch Roles = the other also answers via `answerAlongside`,
  Double Trouble = 2 cards, Your Choice = pick the face, Heart Skip = skip AND
  roll again — plain skip is already penalty-free). Bank of 123 hand-written
  challenges in `lib/dice/config.ts` (6 faces × ≥20, tagged by mode + "a"
  answer / "x" act — act cards have no text box). `dealCards` (pure + tested,
  `lib/dice/logic.ts`): unseen in mode → unseen any mode → repeat; `seen` kept
  on the game row. Custom challenges (`dice_custom`, RLS author-writes,
  partner reads only non-secret) are dealt only on the PARTNER's turn, 3×
  weight; a secret one first appears when dealt (text copied onto
  `current`). Game writes = server actions on the admin client with a
  `version` optimistic lock (double taps never apply twice); clients only
  SELECT. Sync = 2s polling (like the quiz), state lives on the row so
  refresh/reconnect resumes; typed answer drafts in localStorage per roll.
  3D CSS die with heart pips (`dice-cube.tsx`, rotation derived in render,
  reduced-motion safe). Finished turns → `dice_turns` (history + stats);
  "♡ Save Moment" / ♡ in history → `dice_memories` (one per turn, both may
  note/favourite/delete, journal grouped by month). Nothing notifies. Home
  card; not in nav. No photo/voice upload on act cards (done live / via WA).
  Integration test: `node --env-file=.env.local scripts/test-dice.mjs`.
  **Ular Tangga (migration 0030, run after 0029).** A second game kind on the
  same row (`dice_games.kind` 'free'|'board', picked in setup; board is the
  default). 30 squares 6×5 boustrophedon (`lib/dice/board.ts`, pure + tested:
  `LADDERS`, `SNAKES`, `HEARTS`, `stepOn`, `cellOf`; no square chains into
  another). `rollOnBoard`: landing ≥30 = finish (no exact roll); ladder =
  climb at once + a Sweet Words card; snake = card first, pawn slides to the
  tail when the card closes (done OR skip); ♥ = a card from the face's
  category; plain = turn passes, no card. No wild cards on the board.
  `positions` jsonb (uid → square), `last_move` drives the die + pawn
  animation for both screens (`snake-board.tsx`: CSS grid + SVG ladders/
  snakes, pawns glide; mover waits on its old square until the die lands).
  First to 30 = `winner`; the other gets a sweet `prize` from `PRIZES`
  (either may 🎲 swap, only the loser marks `prize_done`; polling continues
  until then).
- **Bulan kita / monthsary (done, no DB/migration).** `/monthsary[?n=]` —
  month N of "us", counted from `STARTED_ON` in `journey-config.ts` (month-end
  clamped: 31 Jan → 28 Feb; pure + tested `lib/monthsary.ts`). Highlights =
  the journey road's footprints inside the month (`getMonthRecap` in
  `lib/journey/queries.ts`, same RLS/privacy as /journey) + plain counts
  (flame days, letters, rated days, memories, watch, photos; zeros hidden).
  ✏️ one hand-written line per month in `LINES` (page.tsx). Story share card
  (`share-card.ts`, 1080×1920). Home: a big card on the day + 2 days after
  (`CELEBRATE_DAYS`), a "Bulan kita" chip otherwise. Not in the nav.
- **Quiz badges (Phase 3, partial, no DB).** `badgesFor` in
  `lib/quiz/logic.ts` derives 8 badges from finished games on read; shown on
  `/quiz`. Surprise questions + memory cards still not built.
- Also built (Phase 6, `e672a85`): `/comfort` Comfort Room, `/for-you`,
  `/reflect` Night Reflection; `/enough` You're Not Too Much.
- **Keepsakes (migration 0031 — run it in the SQL editor).**
  **💭 Ingat ini?** (no DB): Home card resurfacing one old journey footprint
  (`pickRemember` in `lib/journey/logic.ts`, tested: never the last 7 days,
  same day-of-month first, stable per day). **🕰️ Kapsul Waktu** `/capsule`
  + `/capsule/[id]`: either member makes a capsule with an open date (default
  ✏️ 2027-11-01 in `new-capsule.tsx`); both add notes/wishes + optional
  photo/voice (`{space}/{author}/capsule/…`, uploaded first, taken back if the
  row fails). RLS: before opening you read ONLY your own items;
  `capsule_counts()` reveals just how many; `capsule_open()` refuses before
  the date (caller's timezone) and then seals it — no add/remove after. No
  capsule delete. One-time unsealing animation per device (localStorage).
  Home: a chip, plus a card when one is ready. **👀 Dua Sisi** on `/us`:
  `memory_sides` — your version of a memory; the partner's side is readable
  only once you've written yours (RLS via `has_memory_side()`),
  `memory_side_authors()` shows that they wrote one. **📖 Buku Kita** `/book`
  (no DB): cover + one printed page per month (memories with both sides,
  readable letters; sealed-for-you stay out) → browser print / save as PDF;
  print CSS in `globals.css` forces the light palette, app chrome is
  `print:hidden` in the authed layout. Linked from `/us`. Nothing notifies.
- **/us as a memory journal (no migration).** `/us`: opening (real counts,
  zeros hidden, + add → `#add` composer, Buku Kita / Kapsul links) → **kenangan
  pilihan** (`is_featured`, ONE per space enforced in `setFeaturedMemory`:
  clear then set) → **Little Pieces of Us** (`memory-gallery.tsx`, CSS grid
  `grid-flow-dense`, card shape from content via `cardShape`: multi = 2×2
  collage, single = 2 rows, text = paper; 👀 when a side exists; client-side
  search + newest/oldest) → **The Story Continues** (year → month, zig-zag
  centre line on desktop, one column on phone, "someday / undated" last) →
  watch strip → composer → closing lines. Desktop breaks out of the shared
  2xl `<main>` column (wrapper width/translate on `/us` only). Photos are
  always `object-cover` in fixed frames (`memory-thumb.tsx`). Detail
  `/us/[id]`: photo grid + lightbox (`memory-photos.tsx`), story at 65ch,
  Dua Sisi lives here now, prev/next in timeline order, ☆ feature / ✏️ edit /
  delete (`memory-detail-actions.tsx`). Edit = `updateMemory` (zod, RLS 0007
  lets both members edit, new media must be in your own folder, cap
  `MAX_FILES_PER_ACTIVITY`) + `removeMemoryMedia` (admin client, space-checked,
  like `deleteMemory`). Upload path shared by composer + editor:
  `us/upload-media.ts`. Pure + tested: `lib/us/logic.ts` (`groupByYearMonth`,
  `neighbors`, `chronological`, `filterSort`, `memoryStats`, `cardShape`).
- **Hari Ini Punya Kamu — app takeover (migration 0032 — run it in the SQL
  editor).** On a day the author picks in secret, the whole app is about the
  keeper. `takeover_days` (one per space+day, `day` = HER local date): app
  name, accent PRESET key (`rose`/`latte`/`abu`/`lilac` — light+dark values in
  `lib/takeover/logic.ts`, contrast unit-tested ≥4.5:1, never raw hex),
  greeting, ≤4 handwritten notes keyed by page (home/diary/calendar/profile/
  letter, `takeover_notes_valid()` check), optional closing. **RLS is the
  gate**: author reads all + writes own; keeper SELECTs only `day <= today in
  her profiles.timezone` — coming days are invisible (no 🔔, no card, nothing).
  No WhatsApp, no AI. `getTodayTakeover` (react `cache`, keeper's today for
  both roles) is read in the authed layout: wrapper gets `.takeover` + a scoped
  `<style>` from `presetCss` (globals.css untouched), SideRail shows the app
  name, nav "Us" → "Kamu", `TakeoverLayer` (client) plays the intro once per
  device (`takeover:intro:{id}`, keeper only, skippable, reduced-motion safe)
  and pins the page's `HandNote`; the closing shows from 20:00 her time (Home
  card + a dismissable note elsewhere). Home gets `TakeoverHomeCard` on top.
  Cinematic pages (`isCinematic`) are left alone. Author: `/takeover` list,
  `/takeover/new` + `/takeover/[id]` editor with a live phone preview (same
  pieces, `.tk-preview` scope); edit/delete only while the day is ahead
  (`canEdit`, server action — not RLS). Keeper: `/takeover` = "hari-hari punya
  kamu" (read-only), linked from /profile only once one exists. Entry for the
  author: /adore/studio. Integration test: `node --env-file=.env.local
  scripts/test-takeover.mjs`.
- **Android app shell (Capacitor 9, `android/`).** A thin native shell whose
  WebView loads the LIVE site (`capacitor.config.ts` `server.url`), so every
  Vercel deploy reaches the app — no static export. appId
  `com.fajar.littleuniverse`. Never build locally (8 GB laptop, no Android
  Studio/emulator): `.github/workflows/android.yml` builds + signs the release
  APK (push to main touching `android/**`, or "Run workflow"; download the
  artifact). `MainActivity.java` only grants camera/mic to our own origin and
  opens a widget/notification tap's path (`/glimpse`). In-app share/download
  goes through `lib/native-share.ts`. Native code is plain **Java** (no Kotlin
  toolchain). Secrets live ONLY in GitHub Secrets / Vercel env (never git):
  `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`, `GOOGLE_SERVICES_JSON_BASE64` (GitHub);
  `FIREBASE_SERVICE_ACCOUNT` (Vercel, server-only). The keystore + its password
  file sit in the user's home folder — losing them means the app can't be
  updated in place.
- **Sekilas (migrations 0033 + 0034).** Send a photo that pops up on your
  partner's screen + home-screen widget (Locket-style) with our flame streak.
  Web (browser AND app): `/glimpse` — 📸 camera (`capture`) / 🖼️ gallery,
  client compress, caption ≤80, upload first then row (failed save takes the
  file back); history grid per day; sender may "tarik" (delete) own. `glimpses`
  RLS: insert only AS yourself TO your partner from `{space}/{you}/glimpse/`
  (also a table check), both read, no UPDATE — recipient marks seen via
  security-definer `glimpse_seen` (also clears older unseen). A new unseen one
  pops up full screen ONCE from the authed layout (`GlimpseArrival`: polaroid
  + flame, reduced-motion safe). Home card + 🔔 notice. Pure + tested
  `lib/glimpse/logic.ts`; RLS test `scripts/test-glimpse.mjs`.
  **Widget** (`GlimpseWidget` AppWidgetProvider + `WidgetWorker`, 2×2
  resizable): runs outside the WebView, so it authenticates with a **device
  token** — `devices` (0034, owner-only RLS, token stored as SHA-256 hash only,
  client may only change `private_mode`/`label`). The signed-in page in the app
  (`components/native/widget-link.tsx` → `lib/native-widget.ts`) POSTs
  `/api/device` (same-origin + session; ≤3 devices/user) and hands the token to
  the `WidgetBridge` plugin, which keeps it in EncryptedSharedPreferences.
  `GET /api/widget` (Bearer, public path in the proxy, 5s rate limit) returns
  only: partner name, streak, private mode, newest photo FROM the partner
  (10-min signed URL), caption, time. WorkManager refreshes ~every 30 min.
  Private mode (per device, /profile → "widget di HP") blurs the photo
  ALWAYS. "Lepas perangkat ini" and Sign out delete the device row → the widget
  gets 401 and clears itself. RLS test `scripts/test-devices.mjs`.
  **Push** (FCM HTTP v1, `lib/notify/glimpse.ts` + pure `fcm-logic.ts`): JWT
  signed with `node:crypto`, no firebase-admin; after a send, a DATA-only
  message (`type: glimpse`, no photo URL through Google) goes to the partner's
  devices; `PushService` refreshes the widget via `/api/widget` and shows a
  BigPicture notification (no photo in private mode). Phone registers its FCM
  token at `POST /api/widget/fcm` (Bearer device token). Dead tokens are
  nulled. Opt-out `notif_prefs.glimpse_push` (/profile). Android 13+
  permission is asked only after "Boleh ♡" on `/glimpse` (`PushPrompt`).
  Without `GOOGLE_SERVICES_JSON_BASE64` the APK still builds, just without
  push. No WhatsApp, no AI anywhere in Sekilas.
- **Life layer + landing (no DB).** Colours/logo unchanged. `/welcome` is the
  public landing (English lowercase, no data access); signed-out `/` redirects
  there (`lib/supabase/middleware.ts`), `robots` noindex site-wide. Landing
  (`app/welcome/welcome.tsx`) uses `lenis` smooth scroll (landing ONLY),
  starfield canvas, parallax envelope, magnetic CTA, scroll-drawn road, word
  highlight, two keys. App-wide: `components/ui/alive.tsx` (nav loading bar,
  cards rise in on scroll, back-to-top) +
  `spotlight.tsx`; `app/(app)/template.tsx` adds `.feature` to every
  non-full-screen page → staggered rise + hand-drawn wave under the first
  h1 (CSS in `globals.css` "Life layer"). Eyebrow = Caveat. All of it is off
  under reduced motion.
- **Security headers + CSP.** `proxy.ts` builds the CSP per request
  (`lib/csp.ts` + test): fresh nonce (`makeNonce`) passed to the app as
  `x-nonce` + the CSP request header — Next stamps its own scripts, the root
  layout stamps the theme script. Scripts = self + nonce + YouTube IFrame API
  only; frames/img/media = any https (embeds, Watch Together links); connect =
  self + Supabase https/wss; `object-src 'none'`, `frame-ancestors 'none'`,
  `base-uri`/`form-action 'self'`. **Report-Only by default** — violations go
  to `/api/csp-report` (logged as `[csp]` in Vercel logs); set env
  `CSP_ENFORCE=1` to enforce once the logs are clean. Adding a new third-party
  script/connection = edit `buildCsp`. Static hardening headers (nosniff,
  X-Frame-Options DENY, Referrer-Policy, Permissions-Policy camera/mic self)
  live in `next.config.ts`. `browser-image-compression`'s worker loads its lib
  from our own `/public/vendor/` (via `lib/compress.ts` → `compressImage`), not
  jsdelivr — rename the vendored file when the package is upgraded.
- **our year in moments. ♡ (migration 0035 — run it in the SQL editor).**
  `/wrapped` "Our Years Together" archive · `/wrapped/[year]` a 12-page
  full-screen story (cover, numbers → links, memorable moments with an honest
  reason, months (quiet ones said calmly), little details, words, firsts +
  custom milestones, people (no ranking), favourite chapter, reflection, next
  chapter (+ capsule letter for next year via `/capsule?open=&title=`), final
  card). Year = Asia/Jakarta, half-open [Y-01-01, Y+1-01-01); 2026 starts at
  `STARTED_ON`. Live 25–31 Dec (numbers move), final from 1 Jan: numbers frozen
  ONCE into `annual_wrapped.snapshot` (on first open or the daily cron
  `finalizeDueEditions`). Numbers are counts only, computed on the admin client
  with share-safe filters; the road / quotes / songs come from the viewer's
  RLS (journey `getYearRoad`), so nothing private shows. Quotes only from
  OPENED letters + memories, re-checked server-side (`isQuoteOf`). Tables:
  `annual_wrapped` (server-written only), `_highlights` (one chapter per
  person), `_responses` (private until shared), `_views` (own progress, resume),
  `_reactions`, `_exports`; writes refused by RLS once the year is over
  (reactions/progress still allowed). Share card = canvas PNG with toggles +
  preview, never auto-shared. Home: teaser tile from 1 Dec, big card while
  live and until 14 Jan, archive tile after. Pure + tested
  `lib/wrapped/logic.ts`; RLS test `node --env-file=.env.local
  scripts/test-wrapped.mjs`. No AI, nothing notifies.
- Next (optional): unlockables, offline AI letter drafting, polish/a11y/perf.
- Accounts: author fajarardiansyah912@gmail.com (Testing#2007) / keeper
  auliaareregita@gmail.com (mygravita) — both live in Supabase, email-confirmed.
  SEED_* still in .env.local — remove before sharing the repo.
