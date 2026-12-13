-- Kore / Phase 1: identity, profiles, roles, and avatar storage.
-- Run with `supabase db push --remote` after linking your own Supabase project.

create type public.profile_visibility as enum ('public', 'private');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text not null,
  bio text not null default '',
  avatar_path text,
  visibility public.profile_visibility not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username = lower(username) and username ~ '^[a-z0-9_]{3,24}$'),
  constraint profiles_display_name_length check (char_length(btrim(display_name)) between 2 and 40),
  constraint profiles_bio_length check (char_length(bio) <= 160)
);

create unique index profiles_username_lower_uidx on public.profiles (lower(username));
create index profiles_visibility_created_idx on public.profiles (visibility, created_at desc);

create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- A profile is created server-side whenever Supabase Auth creates a user.
-- Username collisions get a deterministic suffix from the new user's UUID.
create or replace function public.handle_new_kore_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  base_username text;
  candidate_username text;
  candidate_display_name text;
begin
  base_username := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, 'member'), '@', 1)),
    '[^a-z0-9_]', '', 'g'
  ));
  if char_length(base_username) < 3 then
    base_username := 'user_' || left(replace(new.id::text, '-', ''), 8);
  end if;
  base_username := left(base_username, 17);
  candidate_username := base_username;

  if exists (select 1 from public.profiles p where lower(p.username) = candidate_username) then
    candidate_username := left(base_username, 15) || '_' || left(replace(new.id::text, '-', ''), 8);
  end if;

  candidate_display_name := left(
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), nullif(split_part(coalesce(new.email, 'New member'), '@', 1), ''), 'New member'),
    40
  );
  if char_length(candidate_display_name) < 2 then candidate_display_name := 'New member'; end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, candidate_username, candidate_display_name)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'member')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created_kore
  after insert on auth.users
  for each row execute function public.handle_new_kore_user();

create or replace function public.is_kore_moderator()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role in ('moderator', 'admin')
  );
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant update (username, display_name, bio, avatar_path, visibility) on public.profiles to authenticated;

drop policy if exists "Members can view public profiles and their own" on public.profiles;
create policy "Members can view public profiles and their own"
  on public.profiles for select to authenticated
  using (visibility = 'public' or id = (select auth.uid()));

drop policy if exists "Members can create their own profile" on public.profiles;
create policy "Members can create their own profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "Members can update their own profile" on public.profiles;
create policy "Members can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;
drop policy if exists "Members can read their own role" on public.user_roles;
create policy "Members can read their own role"
  on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on function public.is_kore_moderator() from public, anon;
grant execute on function public.is_kore_moderator() to authenticated;

-- Avatars are stored in a private bucket; visible profile images are provided
-- through short-lived signed URLs. Mutations are owner-folder restricted.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Members can view visible Kore avatars"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and exists (
      select 1 from public.profiles p
      where p.id::text = (storage.foldername(name))[1]
        and (p.visibility = 'public' or p.id = (select auth.uid()))
    )
  );

create policy "Members can upload their own Kore avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Members can update their own Kore avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Members can delete their own Kore avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

comment on table public.profiles is 'Kore member profiles. Profile updates are owner-only through RLS.';
comment on table public.user_roles is 'Kore role assignments. Writes are intentionally unavailable to normal client sessions.';
comment on column public.profiles.avatar_path is 'Object path inside the private avatars Storage bucket, not an arbitrary external URL.';
