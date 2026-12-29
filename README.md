# SEXY SIX — Deep Tide Edition

A six-person browser-only social space with member profiles, posts, direct messages, a group chat, a Wall of Shame, and a photo Memory Wall.

## This edition

- Updated the site to the supplied Deep Tide colour palette:
  - Mist: `#D4DFE1`
  - Silver mist: `#B6C4C7`
  - Slate: `#67797B`
  - Deep teal: `#054342`
  - Forest black: `#052011`
- Increased the thickness and visibility of the moving water/wind line pattern behind the interface. Cards and widgets remain flat, opaque colours.
- Added the SEXY SIX angular logo as `sexysix-logo.svg` and a matching browser-tab icon as `sexysix-favicon.svg`.
- Added all **38 photos** from the supplied project archive to the Memory Wall using `memory-wall/photos.js`. The original files are kept in the project root and are loaded as static site assets.
- Reduced the group-photo frame and placed a fully functional analog/digital clock beside it on the homepage.
- The clock reads time using the IANA `Asia/Kolkata` time zone and displays IST (UTC+05:30), independent of the visitor's computer time zone.
- Added browser-history routes for Home, Memory Wall, Wall of Shame, profiles, and individual/group chats. Browser Back and Forward restore the previous view.
- Preserved the existing six-member entry screen and shared browser-only entry code.
- No Supabase client, credentials, or schema are required.

## Run locally

1. Extract this ZIP.
2. Open the `S6XY-main` folder.
3. Run `start-preview.bat` on Windows, or run `python -m http.server 8000` from the folder.
4. Open `http://localhost:8000`.
5. Choose a member and enter the shared entry code `SEXYSIX1`.

## Important limitations

This is still a browser-only site. Profiles, posts, likes, comments, reposts, messages, and photos that members add themselves are stored in the visitor's browser and do not synchronise between devices. The shared entry code is included in client-side JavaScript and is not secure authentication. The built-in photo collection is included with the website and will appear for every visitor.

GIPHY search continues to require a permitted API key in `config.js`.
