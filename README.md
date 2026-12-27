# SEXYSIX — open public build

A flat-colour Midnight Six social website with **no sign-in screen and no Supabase dependency**. Anyone who can access the published URL can open the site.

## What changed

- Removed the Supabase client script, Supabase URL/key settings, login form, and account sign-in/sign-out flow.
- The site opens directly to the homepage.
- A **Posting as** selector lets a visitor choose one of the six displayed identities. This is a display choice, not identity verification: anyone can post as anyone.
- Posts, reactions, comments, profile edits, text messages, and wall state are saved in that browser's local storage. Uploaded images are temporary browser previews in this prototype and should be added as hosted/static assets for a permanent gallery.
- Supabase SQL setup is no longer needed and is not included in this ZIP.

## Important: this is not a shared multi-user backend

This is a public static website. Local-storage data is stored separately in each visitor's browser. A post made on one person's device will **not** automatically appear on another person's device. Private DMs are not private in this mode; they are just local demo conversations.

To make posts, chats, likes, comments, and photo uploads sync for everyone without Supabase, a separate shared backend is still required. Removing sign-in does not create shared storage. Any truly open write-enabled backend also allows strangers to post, spam, impersonate the six people, and potentially delete or abuse content unless server-side rules and moderation are added.

## Public-photo and privacy caution

The site is open to everyone. Do not upload identifiable photos, school details, phone numbers, locations, private conversations, or embarrassing material unless everyone shown has explicitly agreed to public sharing. Assume anything posted may be copied or screenshotted. The Wall of Shame should remain friendly and consent-based. In no-login mode, approval is only a visual convention: any visitor can switch to the featured person’s name and approve or remove a submission.

## Preview locally

1. Extract the ZIP.
2. Open `index.html` in a modern browser, or run `python -m http.server 8000` from this folder and open `http://localhost:8000`.
3. Choose a name using **Posting as** in the top bar. All six names are selectable without a login.

## GIPHY

GIF search is optional. Add your GIPHY API key to `GIPHY_API_KEY` in `config.js`. Search results are requested with a PG rating. Without a key, the emoji picker still works.

## Deployment

You can publish the static files on GitHub Pages or another static host. No Supabase project, SQL schema, Auth setup, or Supabase key is required for this local-only public build.
