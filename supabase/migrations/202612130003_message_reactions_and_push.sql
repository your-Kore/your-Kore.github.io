-- Kore: per-message emoji reactions and installed-PWA push subscriptions.
-- Apply with: npx.cmd supabase db push --remote

create table public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('❤️','😂','👍','🔥','😮','😢')),
  created_at timestamptz not null default now(),
  unique (message_id, user_id)
);
create index message_reactions_message_idx on public.message_reactions(message_id, created_at);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant select, insert, update, delete on public.message_reactions to authenticated;
create policy message_reactions_member_read on public.message_reactions
  for select to authenticated using (
    exists (
      select 1 from public.messages m
      join public.conversation_members cm on cm.conversation_id = m.conversation_id
      where m.id = message_reactions.message_id and cm.user_id = (select auth.uid())
    )
  );
create policy message_reactions_member_insert on public.message_reactions
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.messages m
      join public.conversation_members cm on cm.conversation_id = m.conversation_id
      where m.id = message_reactions.message_id and cm.user_id = (select auth.uid())
    )
  );
create policy message_reactions_member_update on public.message_reactions
  for update to authenticated using (
    user_id = (select auth.uid()) and exists (
      select 1 from public.messages m
      join public.conversation_members cm on cm.conversation_id = m.conversation_id
      where m.id = message_reactions.message_id and cm.user_id = (select auth.uid())
    )
  ) with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.messages m
      join public.conversation_members cm on cm.conversation_id = m.conversation_id
      where m.id = message_reactions.message_id and cm.user_id = (select auth.uid())
    )
  );
create policy message_reactions_member_delete on public.message_reactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Link account notifications to messages so reaction notifications can open the chat later.
alter table public.notifications add column if not exists message_id uuid references public.messages(id) on delete cascade;
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('follow','like','comment','message','message_reaction'));
create unique index if not exists notifications_message_reaction_unique
  on public.notifications(user_id, actor_id, kind, message_id)
  where message_id is not null;

create or replace function public.kore_notify_message_reaction()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare target_user uuid;
begin
  select sender_id into target_user from public.messages where id = new.message_id;
  if target_user is not null and target_user <> new.user_id and not public.kore_is_blocked(target_user) then
    insert into public.notifications(user_id, actor_id, kind, message_id)
    values(target_user, new.user_id, 'message_reaction', new.message_id)
    on conflict (user_id, actor_id, kind, message_id) where message_id is not null
    do update set created_at = now(), read_at = null;
  end if;
  return new;
end;
$$;
create trigger message_reactions_notify
  after insert or update of emoji on public.message_reactions
  for each row execute function public.kore_notify_message_reaction();

do $$ begin
  alter publication supabase_realtime add table public.message_reactions;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- Web Push endpoints and encryption keys are private per-user device data.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
create policy push_subscriptions_read_own on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_insert_own on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy push_subscriptions_update_own on public.push_subscriptions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

comment on table public.message_reactions is 'One emoji reaction per user per chat message; visible only to conversation members.';
comment on table public.push_subscriptions is 'Private Web Push endpoints for devices where the user installed Kore and opted in.';
