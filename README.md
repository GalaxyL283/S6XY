# SEXYSIX — private social club

A flat-colour Midnight Six social website prototype, with a Supabase-ready authentication/data layer.

## Design direction

- Flat solid colours only: midnight plum background, plum panels, hot-pink accents, warm beige text.
- Syne display typography + DM Sans body typography.
- Custom circular S emblem and chunky SEXYSIX wordmark.
- Home page: group-photo placeholder, the requested member layout, anthem link and social feed.
- Profiles: editable display name, username and 167-character bio; Posted / Reposted tabs; post, repost and approximate active-time stats.
- Messages: all six member names in the left-hand dropdown, five real one-to-one DM conversations per signed-in person, plus one group chat.
- Shared memory wall, Wall of Shame with featured-member approval, emoji picker and PG-rated GIPHY search.

## Preview it locally

1. Extract the ZIP.
2. Open `index.html` in a modern browser, or run a small local server from this folder (`python -m http.server 8000`) and open `http://localhost:8000`.
3. The project starts in **Design Preview** mode. Choose any of the six names on the sign-in screen to explore the interface. Preview posts and messages are local sample data and do not sync to other devices.

## Turn on private Supabase authentication

The preview login is only for design review. It is **not private authentication**. To launch the real six-member site:

1. Create a Supabase project.
2. In Supabase Authentication settings, turn off public sign-ups. Create the six accounts manually/invite-only. Do not expose a public registration page.
3. Open the Supabase SQL Editor and run `supabase-schema.sql`.
4. Add only the six members' email addresses to `public.member_allowlist` (the commented sample SQL is at the bottom of the file).
5. Add one `public.profiles` row for each Auth user, using the actual Auth user UUID. Keep the usernames unique. The requested names are already prefilled in the commented example.
6. Copy the project URL and anon/public key into `config.js`.
7. Set `PREVIEW_MODE: false` in `config.js`.
8. In Supabase Database > Publications, enable Realtime for `public.messages` (and `public.posts` if you want live-feed subscriptions later). The current page reloads messages on send; the Realtime publication is prepared for the next enhancement.
9. Enable email/password sign-in and set the desired password reset / email confirmation settings.
10. Test with the six accounts and verify a seventh account cannot access data or storage.

**Never put a Supabase service-role key in `config.js` or in browser code.** Only use the anon/public key; RLS is the security boundary. The SQL allowlist is managed from the Supabase SQL Editor/service role, not by members through the site.

## GIPHY

Add a GIPHY API key to `GIPHY_API_KEY` in `config.js`. GIF search is restricted to `rating=pg` in this prototype. Without a key, the emoji picker still works and the site displays a helpful message when GIF search is requested.

## Photos

The website currently uses placeholders. When the final photo ZIP is ready, select and upload the group photo, profile pictures and the shared photo archive into the private `sexysix-private` storage bucket. Do not publish the storage bucket publicly. The app requests signed image URLs for private stored images.

## Important notes before launch

- The Wall of Shame is implemented as a friendly, opt-in joke wall. The featured member must approve submissions before they become visible to the whole group and can remove them. Keep it kind; do not upload private or genuinely humiliating content.
- “Hours online” is an approximate active-tab counter. The page pauses counting while hidden. It is not a precise attendance or surveillance measure.
- In the Messages list, all six members are shown. A signed-in member can open DMs with the other five; self-DMs are not created. Across six accounts, there are 15 unique one-to-one pairings.
- This is a first build. Review and test the SQL policies in the actual Supabase project before putting real photographs or conversations on it.
