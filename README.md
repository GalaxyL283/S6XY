# SEXYSIX — Red / Charcoal Members Club

A refined, flat-colour version of SEXYSIX with a lightweight entry page and local browser storage.

## Entry page

- Choose one of the six profiles: Anirudh, Anisha, Adhita, Dhivi, Rishit, or Maya.
- Shared entry password: `SEXYSIX1`.
- The selected member remains signed in for the current browser tab session. Use **SIGN OUT** to return to the entry page.
- Password visibility toggle is included.

## Important security limitation

This is a static HTML/CSS/JavaScript site. The shared password is embedded in browser JavaScript and can be discovered or bypassed by anyone who inspects the site. It is only a casual entry screen, not secure authentication. Anyone who knows the shared password can select any member and impersonate them. Do not use this version for genuinely private messages, sensitive information, or photos that should not be public.

## Local-only functionality

Posts, likes, comments, reposts, profile edits, chat messages, Wall of Shame submissions and photos are saved in the visitor's browser. They do **not** sync between computers or phones because there is no shared backend in this build. Photos are stored in IndexedDB in that browser; metadata is stored in localStorage. Clearing browser site data may erase local content.

## Included interactions

- Entry / sign-out flow and password visibility toggle.
- Home, Memory Wall, Wall of Shame and Messages navigation.
- Six member profile pages and editable display name, username, bio (167-character limit) and avatar.
- Original posts, likes, comments, reposts and own-post deletion.
- Photo upload for posts, profile pictures, gallery and Wall of Shame.
- Wall of Shame approval / removal controls and member rotation.
- Six direct-message views plus the group chat, emoji picker and optional GIPHY search.
- Approximate online-time counter while the current tab remains visible.

## GIF search

GIF search requires a GIPHY API key. Set `GIPHY_API_KEY` in `config.js`. The request uses the PG rating. Without a key, text chat and the emoji picker continue to work.

## Preview locally

1. Extract the ZIP.
2. Open `index.html` in a current browser, or run `python -m http.server 8000` from this folder.
3. Visit `http://localhost:8000`.
4. Pick a member and enter `SEXYSIX1`.

## Deployment

Upload the files to a static host such as GitHub Pages. No Supabase project, SQL schema, or environment secrets are needed. This does not provide shared live updates between members.
