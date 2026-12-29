# SEXYSIX — the group chat, but a website

A casual six-person social-site demo with the group's photo as the homepage feature.

## What's in this build

- A lightweight entry screen with the six names and shared code `SEXYSIX1`.
- The uploaded group photo on the homepage.
- Clickable face hotspots: Anisha (top-left girl), Dhivi (top-middle girl with glasses), Maya (top-right girl), Adhita (bottom-left boy), Anirudh (bottom-middle boy with tilted head), and Rishit (bottom-right boy).
- Each hotspot opens the matching member profile.
- The YouTube URL is displayed as the group's description and opens in a new tab.
- A gently animated, flat-line water/wind pattern behind the page.
- Solid-colour cards, posts, chat panels and widgets for readability.
- Existing profile, feed, memory wall, Wall of Shame, message, emoji and GIF UI interactions retained.

## Run locally

1. Extract the ZIP.
2. Open `index.html` in a current browser, or run `python -m http.server 8000` from this folder.
3. Visit `http://localhost:8000`.
4. Choose a name and enter `SEXYSIX1`.

## Important notes

This is still a static browser-only version. Its shared password is visible in JavaScript and is not secure authentication. Posts, profiles, photos, Wall of Shame submissions and chats save only in the visitor's browser; they do not sync across different devices. Do not put sensitive content or photos online using this version. GIF search needs a GIPHY API key in `config.js`; the emoji picker and text messaging UI work without one.

The animated background is CSS-only and respects `prefers-reduced-motion`.
