-- Allow curated Wikimedia Commons GIF files in chat messages.
-- The source page and creator/license are displayed in Kore's GIF picker.

alter table public.messages
  drop constraint if exists messages_content_valid;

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
          and media_url ~* '^https://(media[0-9]*\.tenor\.com|media[0-9]*\.giphy\.com|i\.giphy\.com|commons\.wikimedia\.org|upload\.wikimedia\.org)/.+\.gif([?#].*)?$'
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

comment on column public.messages.media_url is
  'Direct GIF URL from approved Tenor/Giphy media hosts or Wikimedia Commons uploads.';
