-- Kore: reliable owner-only post deletion through a narrowly scoped RPC.
-- This avoids relying on the client-side UPDATE response when RLS hides soft-deleted rows.

create or replace function public.kore_delete_own_post(target_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception using message = 'Authentication required', errcode = '42501';
  end if;

  update public.posts
     set deleted_at = coalesce(deleted_at, now())
   where id = target_post_id
     and author_id = current_user_id
     and deleted_at is null;

  if not found then
    if exists (
      select 1 from public.posts
       where id = target_post_id
         and author_id = current_user_id
         and deleted_at is not null
    ) then
      return;
    end if;

    raise exception using message = 'Post not found or you do not have permission to delete it', errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.kore_delete_own_post(uuid) from public, anon;
grant execute on function public.kore_delete_own_post(uuid) to authenticated;

comment on function public.kore_delete_own_post(uuid) is
  'Soft-deletes a post only when the authenticated caller owns it.';
