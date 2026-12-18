alter table public.player_profiles
  add column account_role text not null default 'student',
  add column account_code text,
  add column classroom text,
  add constraint player_profiles_account_role_valid
    check (account_role in ('student', 'teacher')),
  add constraint player_profiles_account_code_valid
    check (
      account_code is null
      or (account_role = 'student' and account_code ~ '^OL[0-9]{3}$')
      or (account_role = 'teacher' and account_code ~ '^[A-Z0-9][A-Z0-9-]{3,23}$')
    ),
  add constraint player_profiles_classroom_valid
    check (classroom is null or classroom ~ '^(7|8|9|10|11|12)[АБ]$');

create unique index player_profiles_account_code_unique
  on public.player_profiles (account_role, upper(account_code))
  where account_code is not null;

drop policy if exists "Players can create their own profile" on public.player_profiles;
create policy "Players can create their own profile"
  on public.player_profiles for insert
  with check (
    auth.uid() = user_id
    and account_role = (auth.jwt() -> 'app_metadata' ->> 'role')
    and account_code = (auth.jwt() -> 'app_metadata' ->> 'account_code')
  );

drop policy if exists "Players can update their own profile" on public.player_profiles;
create policy "Players can update their own profile"
  on public.player_profiles for update
  using (
    auth.uid() = user_id
    and account_role = (auth.jwt() -> 'app_metadata' ->> 'role')
    and account_code = (auth.jwt() -> 'app_metadata' ->> 'account_code')
  )
  with check (
    auth.uid() = user_id
    and account_role = (auth.jwt() -> 'app_metadata' ->> 'role')
    and account_code = (auth.jwt() -> 'app_metadata' ->> 'account_code')
  );

create table public.account_enrollment_codes (
  activation_code_hash text primary key check (activation_code_hash ~ '^[0-9a-f]{64}$'),
  account_code_hash text not null check (account_code_hash ~ '^[0-9a-f]{64}$'),
  account_role text not null check (account_role in ('student', 'teacher')),
  classroom text,
  expires_at timestamptz,
  used_by uuid,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  constraint account_enrollment_codes_classroom_valid
    check (
      (account_role = 'teacher' and classroom is null)
      or (account_role = 'student' and classroom is not null
        and classroom ~ '^(7|8|9|10|11|12)[АБ]$')
    ),
  constraint account_enrollment_codes_used_together
    check ((used_by is null) = (used_at is null)),
  unique (account_role, account_code_hash)
);

alter table public.account_enrollment_codes enable row level security;
revoke all on public.account_enrollment_codes from public, anon, authenticated;
grant select, insert, update, delete on public.account_enrollment_codes to service_role;

create function public.claim_account_enrollment_code(
  p_activation_code_hash text,
  p_account_code_hash text,
  p_account_role text,
  p_user_id uuid
)
returns table (classroom text)
language sql
security definer
set search_path = ''
as $$
  update public.account_enrollment_codes as enrollment
  set used_by = p_user_id,
      used_at = now()
  where enrollment.activation_code_hash = p_activation_code_hash
    and enrollment.account_code_hash = p_account_code_hash
    and enrollment.account_role = p_account_role
    and enrollment.used_at is null
    and (enrollment.expires_at is null or enrollment.expires_at > now())
  returning enrollment.classroom;
$$;

revoke all on function public.claim_account_enrollment_code(text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.claim_account_enrollment_code(text, text, text, uuid)
  to service_role;

create function public.release_account_enrollment_code(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.account_enrollment_codes as enrollment
  set used_by = null,
      used_at = null
  where enrollment.used_by = p_user_id;
$$;

revoke all on function public.release_account_enrollment_code(uuid)
  from public, anon, authenticated;
grant execute on function public.release_account_enrollment_code(uuid)
  to service_role;
