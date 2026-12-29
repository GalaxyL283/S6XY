# SEXY SIX — Midnight Regal Edition

A six-member browser-only social space. The repository includes the web interface, the shared group photograph, the supplied SEXY SIX logo assets, and the Memory Wall photo archive.

## What's included

- **Palette:** `#1A1A2E` midnight navy, `#16213E` deep navy, `#0F3460` blue, `#E94560` red, and `#F9F9F9` off-white.
- **Royal moving background:** slow, thick contour strings behind the interface. Cards, forms, the chat, and widgets use plain solid fills.
- **Logo:** uses the supplied angular `sexysix-logo.png` artwork on the entry screen and as the browser-tab icon; `sexysix-favicon.png` is retained for compact in-page marks.
- **Memory Wall:** all 38 supplied photos are stored in `memory-wall/photos/` with simple filenames to avoid broken paths on static hosting.
- **Homepage:** group photo with invisible clickable face hotspots and a larger chronograph-style IST clock with three working sub-dials.
- **IST clock:** a larger black-and-silver chronograph with three working sub-dials and a red seconds hand. The main hands, 24-hour sub-dial, minute sub-dial, second sub-dial, and digital/date readout all use the IANA `Asia/Kolkata` time zone.
- **Online indicator:** a red dot appears on profile pictures for members with a recent local presence heartbeat. Presence can be shared between tabs using the same browser profile; it does not sync across different devices.
- **Personal Notes:** a self-chat with its own message history for each selected member.
- **The Bro Code:** add a `CODE` word and a `Function` description explaining where, how, and when it is used. Entries are editable by deletion and persist locally.
- **Chat capitalization:** the first letter of each word is automatically capitalized while typing and when messages are displayed.
- **Navigation:** Home, Memory Wall, Wall of Shame, The Bro Code, profiles, and chats use browser-history entries. Back and Forward restore the previous view.
- **Messaging:** five direct conversations, Personal Notes, and the group chat. Group participant names appear in the group-chat header only when that chat is selected.
- **Posts and profiles:** posts, likes, comments, reposts, profile details, profile pictures, and bio editing remain available.
- **GIF/emoji controls:** emoji picker is built in. GIPHY search needs a permitted API key in `config.js`.

## Run locally

1. Extract the ZIP.
2. Open the `S6XY-main` folder.
3. On Windows, double-click `start-preview.bat`.
4. Or run `python -m http.server 8000` from this folder.
5. Open `http://localhost:8000`.
6. Select one of the six member profiles and enter the shared entry code `SEXYSIX1`.

## Important limitations

This is a static, browser-only edition with no backend. Profiles, posts, comments, likes, reposts, messages, Personal Notes, Bro Code entries, uploaded photos, and the shared entry state are stored locally in each browser. They do not synchronise between different people or devices.

The online dot reflects a local heartbeat visible to tabs using the same browser profile. Real cross-device online presence and shared messaging require a backend. The entry password is included in client-side JavaScript and is only a casual gate, not secure authentication.
