# Kore — architecture overview

## Current foundation (phase 1)

```text
Browser / installable PWA
        |
        | public Supabase Publishable key + per-user Auth JWT
        v
Supabase Auth --------------------------+
        |                               |
        | auth.users insert trigger     | signed-in API calls
        v                               v
PostgreSQL: profiles + user_roles <--- RLS policies
        |
        +---- private Storage bucket: avatars
              signed URLs only when the profile is visible to the viewer
```

### Trust boundaries

- Browser contains only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- No service-role key, secret key, admin password, or server-only credential belongs in Vite environment variables.
- The database trigger creates each profile and default `member` role. Users cannot write their own roles.
- `profiles` Row Level Security allows authenticated users to read public profiles and their own private profile. New profiles are private by default; the user opts into public visibility. Insert/update operations are owner-only.
- Avatar objects are stored in a private bucket. Storage SELECT policies mirror profile visibility; signed URLs are created on demand.
- The service worker caches the app shell and static assets only. Supabase Auth, Data API, Storage API, and Functions endpoints are not cached.

## Phase 1 database objects

| Object | Purpose | Status |
|---|---|---|
| `profiles` | Public/private member profile, username, bio, avatar path | Implemented |
| `user_roles` | `member`, `moderator`, `admin` role registry | Implemented |
| `profile_visibility` | `public` / `private` visibility enum | Implemented |
| `handle_new_kore_user()` | Create profile and default role from Auth metadata | Implemented |
| `is_kore_moderator()` | Server-side role check for future moderator-only functions | Implemented |
| `avatars` Storage bucket | Private avatar objects with owner-folder policies | Implemented |

## Planned social domains (future migrations)

These domains are intentionally not exposed yet. Add them in separate migrations with RLS tests before building their UI.

- `posts` — author, text, audience/visibility, timestamps, deleted/hidden status.
- `post_media` — ordered media objects linked to a post; upload path scoped to the owner.
- `comments` — comments/replies with author and moderation state.
- `reactions` — unique `(user_id, post_id, reaction)` rows to prevent duplicate reactions.
- `follows` — directed follow relationships, pending state for private profiles.
- `blocks` — directed block relationships; all feed/search/chat policies must honour blocks.
- `conversations` and `conversation_members` — one-to-one and group chat membership.
- `messages` — conversation-scoped messages; only current members may read/send.
- `notifications` — recipient-scoped events; client cannot forge notification ownership.
- `reports` and `moderation_actions` — private reports and audited moderator decisions.

## Realtime approach

Use Realtime only after RLS is written and verified for each table. For chats, subscribe to changes only for conversations where the user is a member. For notifications, use recipient-scoped rows. Do not broadcast private user content on public channels.

## Public launch checklist

Before a global launch, add and verify: age/region eligibility, real SMTP, CAPTCHA and rate limits, privacy/terms reviewed for target jurisdictions, account deletion/export, abuse reports, blocks, moderation workflows, backups, logs/alerts, and a tested incident process. A social network is not ready for unrestricted public rollout merely because sign-up is technically open.
