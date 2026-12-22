-- Stormester: database og lydmappe i Supabase.
-- Kør filen én gang: Supabase -> SQL Editor -> New query -> indsæt -> Run.
-- Den kan køres igen uden problemer.

-- Én række pr. deltager. Alle resultater ligger i `data`.
create table if not exists public.stormester_players (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  sort_order  double precision not null default 0,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stormester_players_user_idx on public.stormester_players(user_id);

-- Du kan kun se og ændre dine egne rækker.
alter table public.stormester_players enable row level security;
drop policy if exists "own stormester players" on public.stormester_players;
create policy "own stormester players" on public.stormester_players for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.stormester_players to authenticated;

-- Privat mappe til lydbidder og svar. Hver bruger har kun adgang til sin egen undermappe.
insert into storage.buckets (id, name, public) values ('stormester-lyd', 'stormester-lyd', false)
  on conflict (id) do update set public = false;
drop policy if exists "own stormester lyd" on storage.objects;
create policy "own stormester lyd" on storage.objects for all to authenticated
  using (bucket_id = 'stormester-lyd' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'stormester-lyd' and (storage.foldername(name))[1] = (select auth.uid())::text);
