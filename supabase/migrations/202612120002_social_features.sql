-- Kore phase 2: social graph, posts, interactions, messaging, notifications and moderation.
-- Apply after 202612120001_initial_core.sql.

create type public.kore_follow_status as enum ('pending','accepted');
create type public.kore_report_status as enum ('open','resolved','dismissed');

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(blocker_id, blocked_id),
  check(blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks(blocked_id, blocker_id);

create table public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  status public.kore_follow_status not null default 'accepted',
  created_at timestamptz not null default now(),
  unique(follower_id, following_id),
  check(follower_id <> following_id)
);
create index follows_following_idx on public.follows(following_id, status, created_at desc);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint posts_body_length check(char_length(btrim(body)) between 1 and 3000)
);
create index posts_feed_idx on public.posts(created_at desc) where deleted_at is null;
create index posts_author_idx on public.posts(author_id, created_at desc) where deleted_at is null;
create trigger posts_set_updated_at before update on public.posts for each row execute function public.set_updated_at();

create table public.likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(post_id, user_id)
);
create index likes_post_idx on public.likes(post_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments(post_id, created_at);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  title text,
  is_group boolean not null default false,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(conversation_id,user_id)
);
create index conversation_members_user_idx on public.conversation_members(user_id,joined_at desc);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_conversation_idx on public.messages(conversation_id,created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check(kind in ('follow','like','comment','message')),
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique(user_id,actor_id,kind,post_id)
);
create index notifications_user_idx on public.notifications(user_id,created_at desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check(target_type in ('post','profile','message')),
  target_id uuid not null,
  reason text not null check(char_length(btrim(reason)) between 3 and 1000),
  status public.kore_report_status not null default 'open',
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_open_idx on public.reports(status,created_at desc);

create or replace function public.kore_is_blocked(other_user uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=other_user) or (b.blocker_id=other_user and b.blocked_id=(select auth.uid())));
$$;
revoke all on function public.kore_is_blocked(uuid) from public,anon;
grant execute on function public.kore_is_blocked(uuid) to authenticated;

create or replace function public.kore_is_conversation_member(target_conversation uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.conversation_members where conversation_id=target_conversation and user_id=(select auth.uid()));
$$;
revoke all on function public.kore_is_conversation_member(uuid) from public,anon;
grant execute on function public.kore_is_conversation_member(uuid) to authenticated;

create or replace function public.kore_create_direct_conversation(other_user_id uuid)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare me uuid := auth.uid(); conv uuid;
begin
 if me is null or other_user_id is null or me=other_user_id then raise exception 'Invalid conversation members'; end if;
 if public.kore_is_blocked(other_user_id) then raise exception 'Messaging unavailable'; end if;
 select c.id into conv from public.conversations c
 join public.conversation_members a on a.conversation_id=c.id and a.user_id=me
 join public.conversation_members b on b.conversation_id=c.id and b.user_id=other_user_id
 where c.is_group=false and (select count(*) from public.conversation_members m where m.conversation_id=c.id)=2 limit 1;
 if conv is null then
   insert into public.conversations(created_by,is_group) values(me,false) returning id into conv;
   insert into public.conversation_members(conversation_id,user_id) values(conv,me),(conv,other_user_id);
 end if;
 return conv;
end; $$;
revoke all on function public.kore_create_direct_conversation(uuid) from public,anon;
grant execute on function public.kore_create_direct_conversation(uuid) to authenticated;

create or replace function public.kore_create_group_conversation(group_title text, member_user_ids uuid[])
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare me uuid := auth.uid(); conv uuid; member_id uuid;
begin
 if me is null then raise exception 'Authentication required'; end if;
 if group_title is null or char_length(btrim(group_title)) not between 2 and 60 then raise exception 'Group title must be 2–60 characters'; end if;
 if member_user_ids is null or cardinality(member_user_ids) < 2 or cardinality(member_user_ids) > 20 then raise exception 'A group needs 2–20 other members'; end if;
 if exists(select 1 from unnest(member_user_ids) as u(member_id) where member_id=me) then raise exception 'Do not include yourself in member list'; end if;
 if exists(select 1 from unnest(member_user_ids) as u(member_id) where public.kore_is_blocked(member_id)) then raise exception 'A selected member is unavailable'; end if;
 if exists(select 1 from unnest(member_user_ids) as u(member_id) left join public.profiles p on p.id=u.member_id where p.id is null or p.visibility<>'public') then raise exception 'All group members must have public profiles'; end if;
 if cardinality(array(select distinct u.member_id from unnest(member_user_ids) as u(member_id))) <> cardinality(member_user_ids) then raise exception 'Duplicate group members'; end if;
 insert into public.conversations(title,is_group,created_by) values(btrim(group_title),true,me) returning id into conv;
 insert into public.conversation_members(conversation_id,user_id) values(conv,me);
 foreach member_id in array member_user_ids loop
   insert into public.conversation_members(conversation_id,user_id) values(conv,member_id) on conflict do nothing;
 end loop;
 return conv;
end; $$;
revoke all on function public.kore_create_group_conversation(text,uuid[]) from public,anon;
grant execute on function public.kore_create_group_conversation(text,uuid[]) to authenticated;

create or replace function public.kore_notify_interaction()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare target_user uuid; target_post uuid; notification_kind text; actor_user uuid;
begin
 if tg_table_name='follows' then target_user:=new.following_id; actor_user:=new.follower_id; notification_kind:='follow';
 elsif tg_table_name='likes' then select author_id into target_user from public.posts where id=new.post_id; actor_user:=new.user_id; target_post:=new.post_id; notification_kind:='like';
 elsif tg_table_name='comments' then select author_id into target_user from public.posts where id=new.post_id; actor_user:=new.user_id; target_post:=new.post_id; notification_kind:='comment';
 elsif tg_table_name='messages' then
   insert into public.notifications(user_id,actor_id,kind) select user_id,new.sender_id,'message' from public.conversation_members where conversation_id=new.conversation_id and user_id<>new.sender_id
   on conflict(user_id,actor_id,kind,post_id) do update set created_at=now(),read_at=null;
   update public.conversations set updated_at=now() where id=new.conversation_id;
   return new;
 end if;
 if target_user is not null and target_user<>actor_user and not public.kore_is_blocked(target_user) then
   insert into public.notifications(user_id,actor_id,kind,post_id) values(target_user,actor_user,notification_kind,target_post)
   on conflict(user_id,actor_id,kind,post_id) do update set created_at=now(),read_at=null;
 end if;
 return new;
end; $$;
create trigger follows_notify after insert on public.follows for each row when (new.status='accepted') execute function public.kore_notify_interaction();
create trigger likes_notify after insert on public.likes for each row execute function public.kore_notify_interaction();
create trigger comments_notify after insert on public.comments for each row execute function public.kore_notify_interaction();
create trigger messages_notify after insert on public.messages for each row execute function public.kore_notify_interaction();

-- RLS
alter table public.blocks enable row level security;
alter table public.follows enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;

revoke all on public.blocks,public.follows,public.posts,public.likes,public.comments,public.conversations,public.conversation_members,public.messages,public.notifications,public.reports from anon,authenticated;
grant select,insert,delete on public.blocks to authenticated;
grant select,insert,delete on public.follows to authenticated;
grant select,insert,update on public.posts to authenticated;
grant select,insert,delete on public.likes to authenticated;
grant select,insert,delete on public.comments to authenticated;
grant select,insert,update on public.conversations to authenticated;
grant select,insert,delete on public.conversation_members to authenticated;
grant select,insert on public.messages to authenticated;
grant update(read_at) on public.messages to authenticated;
grant select,insert,update on public.notifications to authenticated;
grant select,insert,update on public.reports to authenticated;

create policy blocks_read_self on public.blocks for select to authenticated using(blocker_id=(select auth.uid()));
create policy blocks_insert_self on public.blocks for insert to authenticated with check(blocker_id=(select auth.uid()) and not public.kore_is_blocked(blocked_id));
create policy blocks_delete_self on public.blocks for delete to authenticated using(blocker_id=(select auth.uid()));
create policy follows_read_relevant on public.follows for select to authenticated using(follower_id=(select auth.uid()) or following_id=(select auth.uid()));
create policy follows_insert_self on public.follows for insert to authenticated with check(follower_id=(select auth.uid()) and following_id<>(select auth.uid()) and not public.kore_is_blocked(following_id));
create policy follows_delete_self on public.follows for delete to authenticated using(follower_id=(select auth.uid()) or following_id=(select auth.uid()));
create policy posts_read_visible on public.posts for select to authenticated using(deleted_at is null and not public.kore_is_blocked(author_id) and (author_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=author_id and p.visibility='public')));
create policy posts_create_self on public.posts for insert to authenticated with check(author_id=(select auth.uid()));
create policy posts_update_self on public.posts for update to authenticated using(author_id=(select auth.uid())) with check(author_id=(select auth.uid()));
create policy likes_read_visible on public.likes for select to authenticated using(exists(select 1 from public.posts p where p.id=post_id and p.deleted_at is null));
create policy likes_insert_self on public.likes for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=post_id and p.deleted_at is null and not public.kore_is_blocked(p.author_id)));
create policy likes_delete_self on public.likes for delete to authenticated using(user_id=(select auth.uid()));
create policy comments_read_visible on public.comments for select to authenticated using(exists(select 1 from public.posts p where p.id=post_id and p.deleted_at is null));
create policy comments_insert_self on public.comments for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=post_id and p.deleted_at is null and not public.kore_is_blocked(p.author_id)));
create policy comments_delete_self_or_mod on public.comments for delete to authenticated using(user_id=(select auth.uid()) or public.is_kore_moderator());
create policy conversations_member_read on public.conversations for select to authenticated using(public.kore_is_conversation_member(id));
create policy conversations_member_insert on public.conversations for insert to authenticated with check(created_by=(select auth.uid()));
create policy conversation_members_read on public.conversation_members for select to authenticated using(public.kore_is_conversation_member(conversation_id));
create policy conversation_members_insert on public.conversation_members for insert to authenticated with check(user_id=(select auth.uid()) or exists(select 1 from public.conversations c where c.id=conversation_id and c.created_by=(select auth.uid())));
create policy conversation_members_delete on public.conversation_members for delete to authenticated using(user_id=(select auth.uid()));
create policy messages_member_read on public.messages for select to authenticated using(public.kore_is_conversation_member(conversation_id));
create policy messages_member_send on public.messages for insert to authenticated with check(sender_id=(select auth.uid()) and public.kore_is_conversation_member(conversation_id));
create policy messages_member_update_read on public.messages for update to authenticated using(public.kore_is_conversation_member(conversation_id)) with check(public.kore_is_conversation_member(conversation_id));
create policy notifications_owner_read on public.notifications for select to authenticated using(user_id=(select auth.uid()));
create policy notifications_owner_update on public.notifications for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy reports_create_self on public.reports for insert to authenticated with check(reporter_id=(select auth.uid()));
create policy reports_reporter_or_mod_read on public.reports for select to authenticated using(reporter_id=(select auth.uid()) or public.is_kore_moderator());
create policy reports_mod_update on public.reports for update to authenticated using(public.is_kore_moderator()) with check(public.is_kore_moderator());

-- Enable realtime for the tables used by the live UI. Ignore if already published.
do $$ begin
  alter publication supabase_realtime add table public.posts;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; when undefined_object then null; end $$;

comment on table public.posts is 'Kore public/private social posts; visible only to signed-in members and subject to profile visibility and blocks.';
comment on table public.reports is 'User-submitted moderation reports. Only reporters and moderators can read reports.';


insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('post-media','post-media',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
create policy "Members can view public post media" on storage.objects for select to authenticated using(
 bucket_id='post-media' and exists(select 1 from public.posts p join public.profiles pr on pr.id=p.author_id where p.image_path=name and p.deleted_at is null and (p.author_id=(select auth.uid()) or pr.visibility='public') and not public.kore_is_blocked(p.author_id))
);
create policy "Members can upload own post media" on storage.objects for insert to authenticated with check(bucket_id='post-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Members can delete own post media" on storage.objects for delete to authenticated using(bucket_id='post-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
