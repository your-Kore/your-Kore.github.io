# Kore: GIF catalog and improved chat window

This update builds on the existing message-media migration (`202612130004_message_media_and_stickers.sql`). It adds a curated GIF picker, a bounded messenger-style conversation panel, and a jump-to-latest button.

## What changed

- The GIF button opens a built-in catalog with categories and text search.
- Selecting a GIF sends it directly into the active conversation.
- The original file page, creator and license are shown under each GIF tile.
- The existing manual HTTPS GIF link option remains available.
- The conversation is constrained to a fixed-height, Viber-style frame with its own internal message scroll area; the page no longer needs to scroll through the entire chat history. The mobile layout keeps the conversation list in a compact horizontal strip.
- A floating down-arrow appears when the reader is away from the latest messages. Selecting it scrolls to the newest message.
- A compact chat header shows the selected person or group.

## GIF sources and attribution

The included animations are hosted by Wikimedia Commons. Keep the creator and license attribution links visible if the catalog is modified or reused.

| GIF | Creator | License | Source |
|---|---|---|---|
| Bye-Bye1.gif | Iraqi1 (عراقي1) | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Bye-Bye1.gif |
| Animated Awesome Face smiley.gif | Oneillge2029 after User:East718 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Animated_Awesome_Face_smiley.gif |
| Smiley-Dance.gif | Krabat der Zauberlehrling | CC BY 3.0 | https://commons.wikimedia.org/wiki/File:Smiley-Dance.gif |
| Sad Smiley.gif | Ariking777 | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Sad_Smiley.gif |
| Smiley-Muskel.gif | Krabat der Zauberlehrling | CC BY 3.0 | https://commons.wikimedia.org/wiki/File:Smiley-Muskel.gif |
| Zzz.gif | Feedback | Public Domain | https://commons.wikimedia.org/wiki/File:Zzz.gif |
| Smile animation.gif | Trần Nguyễn Minh Huy | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Smile_animation.gif |
| Cat funny gif.gif | Amrutha Unni | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Cat_funny_gif.gif |
| Cartoon Cat Running.gif | Corwin | CC BY 2.5 | https://commons.wikimedia.org/wiki/File:Cartoon_Cat_Running.gif |
| Animatedkitty.gif | Miranda | CC BY-SA 2.5 | https://commons.wikimedia.org/wiki/File:Animatedkitty.gif |
| Wikipedia20 animated Confetti.gif | Wikimedia Deutschland; Kunal Sen & Tisha Pillai | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Wikipedia20_animated_Confetti.gif |
| WMDE Hand Wave.gif | Wikimedia Deutschland UX Team | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:WMDE_Hand_Wave.gif |

## Apply the database migration

From the project root on Windows PowerShell:

```powershell
npx.cmd supabase db push --remote
```

Migration `202612130005_wikimedia_gif_catalog.sql` updates the message constraint to allow direct GIF URLs served by `upload.wikimedia.org`. If the earlier media migration has not yet been applied, ensure `202612130004_message_media_and_stickers.sql` is present too; Supabase will apply pending migrations in order.

No new environment variables, VAPID keys, edge functions, or storage buckets are needed for this change.

## Verify and publish

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run dev
```

After local verification:

```powershell
git add .
git commit -m "Add GIF picker and messenger-style chat scroll"
git push origin main
```
