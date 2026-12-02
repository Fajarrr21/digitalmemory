-- ============================================================================
-- 0031 — keepsakes: Kapsul Waktu + Dua Sisi Satu Kenangan
--   Run in the SQL editor after 0030. Idempotent — safe to re-run.
--
--  🕰️ time_capsules / capsule_items
--    Either member starts a capsule with an open date (their own timezone).
--    Both drop items in (text + optional photo/voice, files under
--    {space}/{author}/capsule/…). Until it is opened you see ONLY your own
--    items; the partner's are invisible to RLS. capsule_counts() tells both of
--    you how many things are inside without revealing them. capsule_open()
--    refuses before the open date; after that the capsule is sealed forever —
--    no more adding or removing.
--
--  👀 memory_sides
--    Each member's own version of an Our Little Universe memory. You read the
--    partner's side only once you've written yours (has_memory_side(), a
--    security-definer helper so the policy doesn't recurse on its own table).
--    Nothing here notifies.
-- ============================================================================

-- ---------- 🕰️ Kapsul Waktu --------------------------------------------------
create table if not exists public.time_capsules (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.spaces(id) on delete cascade,
  created_by  uuid not null references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 80),
  open_on     date not null,
  opened_at   timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists time_capsules_space_idx on public.time_capsules (space_id, open_on);

create table if not exists public.capsule_items (
  id            uuid primary key default gen_random_uuid(),
  capsule_id    uuid not null references public.time_capsules(id) on delete cascade,
  space_id      uuid not null references public.spaces(id) on delete cascade,
  author_id     uuid not null references auth.users(id) on delete cascade,
  kind          text not null check (kind in ('note', 'wish')),
  body          text check (char_length(body) <= 3000),
  photo_path    text,
  audio_path    text,
  audio_seconds int check (audio_seconds between 1 and 300),
  created_at    timestamptz not null default now(),
  constraint capsule_item_not_empty check (
    nullif(trim(body), '') is not null or photo_path is not null or audio_path is not null
  ),
  constraint capsule_media_in_own_folder check (
    (photo_path is null or photo_path like space_id::text || '/' || author_id::text || '/capsule/%')
    and (audio_path is null or audio_path like space_id::text || '/' || author_id::text || '/capsule/%')
  )
);
create index if not exists capsule_items_capsule_idx on public.capsule_items (capsule_id);

alter table public.time_capsules enable row level security;
alter table public.capsule_items enable row level security;

drop policy if exists time_capsules_select on public.time_capsules;
create policy time_capsules_select on public.time_capsules for select
  using (public.is_member(space_id));
drop policy if exists time_capsules_insert on public.time_capsules;
create policy time_capsules_insert on public.time_capsules for insert
  with check (public.is_member(space_id) and created_by = auth.uid() and opened_at is null);
-- No update/delete policy: opening goes through capsule_open(); a capsule is
-- never taken back once both of you may have put something in it.

-- Own items always; the partner's only after the capsule is opened.
drop policy if exists capsule_items_select on public.capsule_items;
create policy capsule_items_select on public.capsule_items for select
  using (
    public.is_member(space_id)
    and (
      author_id = auth.uid()
      or exists (
        select 1 from public.time_capsules c
        where c.id = capsule_id and c.opened_at is not null
      )
    )
  );
drop policy if exists capsule_items_insert on public.capsule_items;
create policy capsule_items_insert on public.capsule_items for insert
  with check (
    author_id = auth.uid()
    and public.is_member(space_id)
    and exists (
      select 1 from public.time_capsules c
      where c.id = capsule_id and c.space_id = capsule_items.space_id and c.opened_at is null
    )
  );
drop policy if exists capsule_items_delete on public.capsule_items;
create policy capsule_items_delete on public.capsule_items for delete
  using (
    author_id = auth.uid()
    and exists (select 1 from public.time_capsules c where c.id = capsule_id and c.opened_at is null)
  );

-- How many things each of you put in — never what they are.
create or replace function public.capsule_counts(p_space uuid)
returns table (capsule_id uuid, author_id uuid, n int)
language sql stable security definer set search_path = public as $$
  select i.capsule_id, i.author_id, count(*)::int
    from public.capsule_items i
   where i.space_id = p_space and public.is_member(p_space)
   group by i.capsule_id, i.author_id;
$$;
revoke all on function public.capsule_counts(uuid) from public, anon;
grant execute on function public.capsule_counts(uuid) to authenticated;

-- Open on/after the date, in the caller's own timezone. Idempotent.
create or replace function public.capsule_open(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  c public.time_capsules;
  tz text;
begin
  select * into c from public.time_capsules where id = p_id for update;
  if not found or not public.is_member(c.space_id) then
    raise exception 'capsule_forbidden' using errcode = '42501';
  end if;
  if c.opened_at is not null then return; end if;
  select coalesce(nullif(timezone, ''), 'Asia/Jakarta') into tz from public.profiles where id = auth.uid();
  if (now() at time zone coalesce(tz, 'Asia/Jakarta'))::date < c.open_on then
    raise exception 'capsule_not_yet' using errcode = 'P0001';
  end if;
  update public.time_capsules set opened_at = now() where id = c.id;
end;
$$;
revoke all on function public.capsule_open(uuid) from public, anon;
grant execute on function public.capsule_open(uuid) to authenticated;

-- ---------- 👀 Dua Sisi Satu Kenangan ----------------------------------------
create table if not exists public.memory_sides (
  memory_id   uuid not null references public.our_memories(id) on delete cascade,
  space_id    uuid not null references public.spaces(id) on delete cascade,
  author_id   uuid not null references auth.users(id) on delete cascade,
  body        text not null check (char_length(trim(body)) between 1 and 3000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (memory_id, author_id)
);

create or replace function public.has_memory_side(p_memory uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memory_sides where memory_id = p_memory and author_id = auth.uid()
  );
$$;
revoke all on function public.has_memory_side(uuid) from public, anon;
grant execute on function public.has_memory_side(uuid) to authenticated;

alter table public.memory_sides enable row level security;

drop policy if exists memory_sides_select on public.memory_sides;
create policy memory_sides_select on public.memory_sides for select
  using (
    public.is_member(space_id)
    and (author_id = auth.uid() or public.has_memory_side(memory_id))
  );
drop policy if exists memory_sides_insert on public.memory_sides;
create policy memory_sides_insert on public.memory_sides for insert
  with check (
    author_id = auth.uid()
    and public.is_member(space_id)
    and exists (select 1 from public.our_memories m where m.id = memory_id and m.space_id = memory_sides.space_id)
  );
drop policy if exists memory_sides_update on public.memory_sides;
create policy memory_sides_update on public.memory_sides for update
  using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists memory_sides_delete on public.memory_sides;
create policy memory_sides_delete on public.memory_sides for delete
  using (author_id = auth.uid());

-- Who has written a side (not what) — so "Dia sudah menulis versinya 🤫" can show.
create or replace function public.memory_side_authors(p_space uuid)
returns table (memory_id uuid, author_id uuid)
language sql stable security definer set search_path = public as $$
  select s.memory_id, s.author_id from public.memory_sides s
   where s.space_id = p_space and public.is_member(p_space);
$$;
revoke all on function public.memory_side_authors(uuid) from public, anon;
grant execute on function public.memory_side_authors(uuid) to authenticated;
