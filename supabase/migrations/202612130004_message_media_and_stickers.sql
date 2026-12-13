-- Kore: image/GIF messages and an in-chat sticker picker.
-- Apply with: npx.cmd supabase db push --remote

alter table public.messages
  add column if not exists message_type text not null default 'text',
  add column if not exists media_path text,
  add column if not exists media_url text,
  add column if not exists sticker_code text;

-- Text-only messages keep the existing 1..4000 validation. Media/stickers may
-- have an empty body, with their content carried by the corresponding column.
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages drop constraint if exists messages_content_valid;
alter table public.messages
  add constraint messages_content_valid check (
    (
      message_type = 'text'
      and char_length(btrim(body)) between 1 and 4000
      and media_path is null and media_url is null and sticker_code is null
    )
    or (
      message_type = 'image'
      and media_path is not null and media_url is null and sticker_code is null
      and char_length(body) <= 1000
    )
    or (
      message_type = 'gif'
      and (
        (media_path is not null and media_url is null)
        or (
          media_url is not null and media_path is null
          and media_url ~* '^https://(media[0-9]*\.tenor\.com|media[0-9]*\.giphy\.com|i\.giphy\.com)/.+\.gif([?#].*)?$'
        )
      )
      and sticker_code is null
      and char_length(body) <= 1000
    )
    or (
      message_type = 'sticker'
      and sticker_code in ('🥹','😎','😂','😍','🤗','😭','🎉','💖','🔥','👏','🫶','✨','🐱','🐸','🌸','🍓')
      and media_path is null and media_url is null
      and char_length(body) <= 1000
    )
  );

create index if not exists messages_media_path_idx
  on public.messages(media_path) where media_path is not null;

-- Private bucket: only members of the conversation can read its attachments.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-media',
  'chat-media',
  false,
  15728640,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict(id) do update
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Kore chat members can view chat media" on storage.objects;
create policy "Kore chat members can view chat media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'chat-media'
    and exists (
      select 1
      from public.conversation_members cm
      where cm.conversation_id::text = (storage.foldername(name))[1]
        and cm.user_id = (select auth.uid())
    )
  );

drop policy if exists "Kore members can upload chat media" on storage.objects;
create policy "Kore members can upload chat media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1
      from public.conversation_members cm
      where cm.conversation_id::text = (storage.foldername(name))[1]
        and cm.user_id = (select auth.uid())
    )
  );

drop policy if exists "Kore members can delete own chat media" on storage.objects;
create policy "Kore members can delete own chat media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1
      from public.conversation_members cm
      where cm.conversation_id::text = (storage.foldername(name))[1]
        and cm.user_id = (select auth.uid())
    )
  );

comment on column public.messages.message_type is 'Message payload kind: text, image, gif or sticker.';
comment on column public.messages.media_path is 'Private chat-media storage path; readable only by conversation members.';
comment on column public.messages.media_url is 'Direct GIF URL from approved Tenor/Giphy media hosts.';
comment on column public.messages.sticker_code is 'Emoji sticker identifier from the built-in Kore sticker set.';
