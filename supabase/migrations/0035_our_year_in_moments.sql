-- ============================================================================
-- 0035 — our year in moments. ♡ (annual wrapped)
--   Run in the SQL editor after 0034. Idempotent — safe to re-run.
--
--  Nothing from Diary / Letters / Album is copied here. These tables only hold
--  what the wrapped itself adds: the edition (+ a frozen NUMBERS-ONLY snapshot
--  once the year is over), what either of you picked as a highlight, your
--  reflections, reading progress, reactions and an export log.
--
--  annual_wrapped           one row per (space, year). Written ONLY by trusted
--                           server code (service role): opened on first visit
--                           from 25 Dec, finalized from 1 Jan (Asia/Jakarta).
--                           Members may read it.
--  annual_wrapped_highlights  picks: memorable / milestone / chapter / quote.
--                           Members read; you add/remove only your own, and
--                           only while the year is still running.
--  annual_wrapped_responses reflections. PRIVATE to the writer until they set
--                           visibility = 'shared'.
--  annual_wrapped_views     your own reading progress (owner-only).
--  annual_wrapped_reactions one reaction per page per person; members read.
--  annual_wrapped_exports   which card you saved (owner-only, metadata only).
-- ============================================================================

create table if not exists public.annual_wrapped (
  id            uuid primary key default gen_random_uuid(),
  space_id      uuid not null references public.spaces(id) on delete cascade,
  year          int  not null check (year between 2020 and 2200),
  status        text not null default 'live' check (status in ('upcoming', 'live', 'finalized')),
  opened_at     timestamptz,
  finalized_at  timestamptz,
  snapshot      jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint uq_wrapped_per_year unique (space_id, year)
);

-- True while the edition's year is still running in Asia/Jakarta (the year
-- boundary the whole feature uses). Picks and reflections freeze after it.
create or replace function public.wrapped_open_for_edits(p_wrapped uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.annual_wrapped w
     where w.id = p_wrapped
       and public.is_member(w.space_id)
       and w.status <> 'finalized'
       and (now() at time zone 'Asia/Jakarta')::date < make_date(w.year + 1, 1, 1)
  );
$$;
revoke all on function public.wrapped_open_for_edits(uuid) from public, anon;
grant execute on function public.wrapped_open_for_edits(uuid) to authenticated;

create or replace function public.wrapped_member(p_wrapped uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.annual_wrapped w
     where w.id = p_wrapped and public.is_member(w.space_id)
  );
$$;
revoke all on function public.wrapped_member(uuid) from public, anon;
grant execute on function public.wrapped_member(uuid) to authenticated;

create table if not exists public.annual_wrapped_highlights (
  id              uuid primary key default gen_random_uuid(),
  wrapped_id      uuid not null references public.annual_wrapped(id) on delete cascade,
  -- 'footprint' = a thing on the journey road ("memory:<uuid>", "letter:<uuid>"…),
  -- 'custom' = a milestone the app never recorded (title + date only).
  source_type     text not null check (source_type in ('footprint', 'custom')),
  source_id       text check (source_id is null or source_id ~ '^[a-z-]+:[0-9a-f-]{1,40}$'),
  highlight_type  text not null check (highlight_type in ('memorable', 'milestone', 'chapter', 'quote')),
  selected_by     uuid not null references auth.users(id) on delete cascade,
  title           text check (char_length(title) between 1 and 80),
  happened_on     date,
  quote_text      text check (char_length(quote_text) between 3 and 300),
  created_at      timestamptz not null default now(),
  constraint wrapped_highlight_shape check (
    (source_type = 'footprint' and source_id is not null)
    or (source_type = 'custom' and highlight_type = 'milestone' and title is not null and happened_on is not null)
  ),
  constraint wrapped_quote_has_text check ((highlight_type = 'quote') = (quote_text is not null))
);
create index if not exists wrapped_highlights_idx on public.annual_wrapped_highlights (wrapped_id);
-- Each of you has at most ONE favorite chapter; the same thing once per kind.
create unique index if not exists uq_wrapped_chapter
  on public.annual_wrapped_highlights (wrapped_id, selected_by) where highlight_type = 'chapter';
create unique index if not exists uq_wrapped_pick
  on public.annual_wrapped_highlights (wrapped_id, selected_by, highlight_type, source_id)
  where source_type = 'footprint' and highlight_type <> 'quote';

create table if not exists public.annual_wrapped_responses (
  id            uuid primary key default gen_random_uuid(),
  wrapped_id    uuid not null references public.annual_wrapped(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  question_key  text not null check (question_key ~ '^[a-z_]{2,24}$'),
  answer        text not null check (char_length(trim(answer)) between 1 and 1500),
  visibility    text not null default 'private' check (visibility in ('private', 'shared')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint uq_wrapped_answer unique (wrapped_id, user_id, question_key)
);

create table if not exists public.annual_wrapped_views (
  id              uuid primary key default gen_random_uuid(),
  wrapped_id      uuid not null references public.annual_wrapped(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  last_page       int  not null default 0 check (last_page between 0 and 50),
  completed_at    timestamptz,
  last_opened_at  timestamptz not null default now(),
  constraint uq_wrapped_view unique (wrapped_id, user_id)
);

create table if not exists public.annual_wrapped_reactions (
  id             uuid primary key default gen_random_uuid(),
  wrapped_id     uuid not null references public.annual_wrapped(id) on delete cascade,
  user_id        uuid not null references auth.users(id) on delete cascade,
  page_key       text not null check (page_key ~ '^[a-z_]{2,24}$'),
  reaction_type  text not null check (reaction_type in ('remember', 'special', 'favorite', 'again')),
  created_at     timestamptz not null default now(),
  constraint uq_wrapped_reaction unique (wrapped_id, user_id, page_key)
);

create table if not exists public.annual_wrapped_exports (
  id           uuid primary key default gen_random_uuid(),
  wrapped_id   uuid not null references public.annual_wrapped(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  export_type  text not null check (export_type ~ '^[a-z_,]{2,80}$'),
  created_at   timestamptz not null default now()
);

alter table public.annual_wrapped enable row level security;
alter table public.annual_wrapped_highlights enable row level security;
alter table public.annual_wrapped_responses enable row level security;
alter table public.annual_wrapped_views enable row level security;
alter table public.annual_wrapped_reactions enable row level security;
alter table public.annual_wrapped_exports enable row level security;

-- Edition: read-only for members. No insert/update/delete policy at all —
-- opening and finalizing happen in trusted server code only.
drop policy if exists annual_wrapped_select on public.annual_wrapped;
create policy annual_wrapped_select on public.annual_wrapped for select
  using (public.is_member(space_id));

-- Highlights
drop policy if exists wrapped_highlights_select on public.annual_wrapped_highlights;
create policy wrapped_highlights_select on public.annual_wrapped_highlights for select
  using (public.wrapped_member(wrapped_id));
drop policy if exists wrapped_highlights_insert on public.annual_wrapped_highlights;
create policy wrapped_highlights_insert on public.annual_wrapped_highlights for insert
  with check (selected_by = auth.uid() and public.wrapped_open_for_edits(wrapped_id));
drop policy if exists wrapped_highlights_delete on public.annual_wrapped_highlights;
create policy wrapped_highlights_delete on public.annual_wrapped_highlights for delete
  using (selected_by = auth.uid() and public.wrapped_open_for_edits(wrapped_id));

-- Reflections: yours always; the partner's only once they share it.
drop policy if exists wrapped_responses_select on public.annual_wrapped_responses;
create policy wrapped_responses_select on public.annual_wrapped_responses for select
  using (
    user_id = auth.uid()
    or (visibility = 'shared' and public.wrapped_member(wrapped_id))
  );
drop policy if exists wrapped_responses_insert on public.annual_wrapped_responses;
create policy wrapped_responses_insert on public.annual_wrapped_responses for insert
  with check (user_id = auth.uid() and public.wrapped_open_for_edits(wrapped_id));
drop policy if exists wrapped_responses_update on public.annual_wrapped_responses;
create policy wrapped_responses_update on public.annual_wrapped_responses for update
  using (user_id = auth.uid() and public.wrapped_open_for_edits(wrapped_id))
  with check (user_id = auth.uid() and public.wrapped_open_for_edits(wrapped_id));
drop policy if exists wrapped_responses_delete on public.annual_wrapped_responses;
create policy wrapped_responses_delete on public.annual_wrapped_responses for delete
  using (user_id = auth.uid() and public.wrapped_open_for_edits(wrapped_id));

-- Reading progress: strictly your own (works on the archive too).
drop policy if exists wrapped_views_own on public.annual_wrapped_views;
create policy wrapped_views_own on public.annual_wrapped_views for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.wrapped_member(wrapped_id));

-- Reactions: members read; you write only your own (archive too).
drop policy if exists wrapped_reactions_select on public.annual_wrapped_reactions;
create policy wrapped_reactions_select on public.annual_wrapped_reactions for select
  using (public.wrapped_member(wrapped_id));
drop policy if exists wrapped_reactions_insert on public.annual_wrapped_reactions;
create policy wrapped_reactions_insert on public.annual_wrapped_reactions for insert
  with check (user_id = auth.uid() and public.wrapped_member(wrapped_id));
drop policy if exists wrapped_reactions_update on public.annual_wrapped_reactions;
create policy wrapped_reactions_update on public.annual_wrapped_reactions for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.wrapped_member(wrapped_id));
drop policy if exists wrapped_reactions_delete on public.annual_wrapped_reactions;
create policy wrapped_reactions_delete on public.annual_wrapped_reactions for delete
  using (user_id = auth.uid());

-- Export log: your own only.
drop policy if exists wrapped_exports_own on public.annual_wrapped_exports;
create policy wrapped_exports_own on public.annual_wrapped_exports for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.wrapped_member(wrapped_id));
