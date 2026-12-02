-- ============================================================================
--  0032 — Hari Ini Punya Kamu (app takeover)
--  On a day the author picks in secret, the whole app becomes about the keeper.
--  RLS is the gate: the keeper can only SELECT rows whose day is today or
--  earlier in HER timezone (profiles.timezone) — a coming takeover is
--  invisible, through the API too. Only the author writes. Nothing notifies.
-- ============================================================================

create or replace function public.takeover_notes_valid(n jsonb)
returns boolean
language plpgsql immutable as $$
declare
  k text;
  v jsonb;
  cnt int := 0;
begin
  if n is null or jsonb_typeof(n) <> 'object' then
    return false;
  end if;
  for k, v in select * from jsonb_each(n) loop
    cnt := cnt + 1;
    if k not in ('home', 'diary', 'calendar', 'profile', 'letter') then return false; end if;
    if jsonb_typeof(v) <> 'string' then return false; end if;
    if char_length(v #>> '{}') not between 1 and 280 then return false; end if;
  end loop;
  return cnt <= 4;
end;
$$;

create table if not exists public.takeover_days (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.spaces(id) on delete cascade,
  created_by  uuid not null references public.profiles(id) on delete cascade,
  day         date not null,                -- the keeper's local date
  app_name    text not null check (char_length(app_name) between 1 and 40),
  accent      text not null default 'rose' check (accent in ('rose', 'latte', 'abu', 'lilac')),
  greeting    text not null check (char_length(greeting) between 1 and 600),
  notes       jsonb not null default '{}'::jsonb,
  closing     text check (closing is null or char_length(closing) between 1 and 200),
  created_at  timestamptz not null default now(),
  constraint uq_takeover_day unique (space_id, day),
  constraint takeover_notes_ok check (public.takeover_notes_valid(notes))
);

alter table public.takeover_days enable row level security;

drop policy if exists takeover_select on public.takeover_days;
create policy takeover_select on public.takeover_days for select
  using (
    public.is_member(space_id)
    and (
      public.has_role(space_id, 'author')
      or day <= (now() at time zone coalesce(
           (select nullif(p.timezone, '') from public.profiles p where p.id = auth.uid()),
           'Asia/Jakarta'))::date
    )
  );

drop policy if exists takeover_insert on public.takeover_days;
create policy takeover_insert on public.takeover_days for insert
  with check (public.has_role(space_id, 'author') and created_by = auth.uid());

drop policy if exists takeover_update on public.takeover_days;
create policy takeover_update on public.takeover_days for update
  using (public.has_role(space_id, 'author') and created_by = auth.uid())
  with check (public.has_role(space_id, 'author') and created_by = auth.uid());

drop policy if exists takeover_delete on public.takeover_days;
create policy takeover_delete on public.takeover_days for delete
  using (public.has_role(space_id, 'author') and created_by = auth.uid());
