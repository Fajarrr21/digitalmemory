-- Sekilas (glimpses): a photo sent to your partner that pops up on their
-- screen (and, later, their home-screen widget). Photo in the private `media`
-- bucket under {space_id}/{sender_id}/glimpse/…  Run once in the SQL editor.

create table if not exists public.glimpses (
  id            uuid primary key default gen_random_uuid(),
  space_id      uuid not null references public.spaces(id) on delete cascade,
  sender_id     uuid not null references auth.users(id) on delete cascade,
  recipient_id  uuid not null references auth.users(id) on delete cascade,
  photo_path    text not null,
  caption       text check (caption is null or char_length(caption) between 1 and 80),
  created_at    timestamptz not null default now(),
  seen_at       timestamptz,
  constraint glimpse_not_self check (sender_id <> recipient_id),
  -- The photo must live in the sender's own glimpse folder of this space.
  constraint glimpse_photo_folder check (
    photo_path like space_id::text || '/' || sender_id::text || '/glimpse/%'
    and photo_path not like '%..%'
  )
);

create index if not exists idx_glimpses_recipient
  on public.glimpses(recipient_id, created_at desc);
create index if not exists idx_glimpses_space
  on public.glimpses(space_id, created_at desc);

alter table public.glimpses enable row level security;

-- Both members see the whole back-and-forth.
drop policy if exists glimpses_select on public.glimpses;
create policy glimpses_select on public.glimpses for select
  using (public.is_member(space_id)
         and (sender_id = auth.uid() or recipient_id = auth.uid()));

-- Send only AS yourself, only TO the other member, unseen, from your own folder.
drop policy if exists glimpses_insert on public.glimpses;
create policy glimpses_insert on public.glimpses for insert
  with check (
    sender_id = auth.uid()
    and public.is_member(space_id)
    and recipient_id <> auth.uid()
    and exists (select 1 from public.space_members m
                 where m.space_id = glimpses.space_id and m.user_id = glimpses.recipient_id)
    and seen_at is null
    and photo_path like space_id::text || '/' || auth.uid()::text || '/glimpse/%'
  );

-- Only the sender may take one back. No UPDATE policy: seen goes via glimpse_seen.
drop policy if exists glimpses_delete on public.glimpses;
create policy glimpses_delete on public.glimpses for delete
  using (sender_id = auth.uid());

-- The recipient saw it (this one and everything older that was waiting).
create or replace function public.glimpse_seen(p_glimpse uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  g public.glimpses;
begin
  select * into g from public.glimpses where id = p_glimpse;
  if not found or g.recipient_id is distinct from auth.uid() then
    raise exception 'glimpse_forbidden' using errcode = '42501';
  end if;
  update public.glimpses
     set seen_at = now()
   where recipient_id = auth.uid() and space_id = g.space_id
     and seen_at is null and created_at <= g.created_at;
end;
$$;

revoke all on function public.glimpse_seen(uuid) from public, anon;
grant execute on function public.glimpse_seen(uuid) to authenticated;
