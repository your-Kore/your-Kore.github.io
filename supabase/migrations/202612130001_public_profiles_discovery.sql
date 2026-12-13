-- Kore: make member discovery work for an open social network.
-- New profiles are public by default. Existing profiles are switched to public
-- because the original onboarding default made every early member private,
-- which hid their profiles from search and their posts from the shared feed.
-- Members can still choose Private in profile settings after this migration.

alter table public.profiles
  alter column visibility set default 'public';

update public.profiles
set visibility = 'public',
    updated_at = now()
where visibility = 'private';

comment on column public.profiles.visibility is
  'Public profiles appear in member search and the shared feed. Members may choose private in profile settings.';
