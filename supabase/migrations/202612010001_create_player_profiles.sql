create table public.player_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 16),
  avatar_config jsonb not null default '{"hairColor":"#ff83bd","uniformColor":"#1d2f6e","style":"bow"}'::jsonb,
  created_at timestamptz not null default now(),
  constraint player_profiles_avatar_config_valid check (
    jsonb_typeof(avatar_config) = 'object'
    and avatar_config - 'hairColor' - 'uniformColor' - 'style' = '{}'::jsonb
    and jsonb_typeof(avatar_config -> 'hairColor') = 'string'
    and avatar_config ->> 'hairColor' ~ '^#[0-9A-Fa-f]{6}$'
    and jsonb_typeof(avatar_config -> 'uniformColor') = 'string'
    and avatar_config ->> 'uniformColor' ~ '^#[0-9A-Fa-f]{6}$'
    and jsonb_typeof(avatar_config -> 'style') = 'string'
    and avatar_config ->> 'style' in ('bow', 'spiky', 'long', 'fox')
  )
);

alter table public.player_profiles enable row level security;

create policy "Players can read their own profile"
  on public.player_profiles for select
  using (auth.uid() = user_id);

create policy "Players can create their own profile"
  on public.player_profiles for insert
  with check (auth.uid() = user_id);

create policy "Players can update their own profile"
  on public.player_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Players can delete their own profile"
  on public.player_profiles for delete
  using (auth.uid() = user_id);
