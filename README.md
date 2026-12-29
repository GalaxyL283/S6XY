# SEXYSIX — Burgundy Luxe Edition

A simple six-person group site with a photo-led home page, member profiles, posts, a memory wall, a Wall of Shame and chat screens.

## What's changed in this edition

- Burgundy Luxe palette from the supplied reference: Oxblood `#3B0A14`, Burgundy `#6B1D2A`, Soft Gold `#B79A6A`, Taupe `#D8C9B0`, and Cream `#F6F1EA`.
- Flat-colour panels and widgets. A subtle moving line pattern remains behind the interface.
- Cleaner entry page and homepage with decorative copy removed.
- The homepage group photograph is stored beside `index.html` as `sexysix-group-photo.webp`, so its relative path remains stable when the folder is moved or hosted.
- The six face hotspots are invisible but clickable: Anisha (top-left girl), Dhivi (top-middle girl), Maya (top-right girl), Adhita (bottom-left boy), Anirudh (bottom-middle boy), and Rishit (bottom-right boy).
- The YouTube link appears under the label **The Group Anthem**.
- Group participant names appear in the chat header only when the Group chat is selected. The individual DM list remains available from Messages.
- Old demo-only sample posts and messages have been removed; members can create their own.

## Run locally

1. Extract the ZIP.
2. Open the `S6XY-main` folder.
3. Run `start-preview.bat`, or run `python -m http.server 8000` from this folder.
4. Visit `http://localhost:8000`.
5. Choose a name and enter the shared entry password `SEXYSIX1`.

## Important

This is a browser-only build without Supabase or a shared backend. The common entry password is visible in the client-side JavaScript and is not secure authentication. Posts, profiles, chats and uploaded images are saved only in each visitor's browser and do not synchronise across devices. GIPHY search still needs a GIPHY API key in `config.js`.
