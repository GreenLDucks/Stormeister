-- Stormester: database i Supabase.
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
