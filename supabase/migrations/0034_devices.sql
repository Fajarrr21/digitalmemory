-- Sekilas widget: a phone's home-screen widget runs OUTSIDE the WebView, so it
-- can't use the Supabase cookie. Each linked phone gets a long random device
-- token; only its SHA-256 hash lives here. /api/widget looks the hash up with
-- the service role. Run once in the SQL editor (after 0033).

create table if not exists public.devices (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  space_id      uuid not null references public.spaces(id) on delete cascade,
  token_hash    text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  fcm_token     text,
  label         text check (label is null or char_length(label) <= 60),
  -- Home screens are seen by others: blur the photo when on.
  private_mode  boolean not null default false,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);

create index if not exists idx_devices_user on public.devices(user_id);

alter table public.devices enable row level security;

-- Owner-only. Creating a device happens on the server (it mints the token).
drop policy if exists devices_select on public.devices;
create policy devices_select on public.devices for select
  using (user_id = auth.uid());

drop policy if exists devices_update on public.devices;
create policy devices_update on public.devices for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists devices_delete on public.devices;
create policy devices_delete on public.devices for delete
  using (user_id = auth.uid());

-- The owner may only flip private_mode / label; the token and the rest are fixed.
revoke update on public.devices from authenticated;
grant update (private_mode, label) on public.devices to authenticated;
