# SEXY SIX — Midnight Regal Edition

A six-member, browser-only social space. This GitHub-ready folder includes the website interface, your supplied transparent SEXY SIX logo, the shared group photograph, and all 38 Memory Wall photos.

## Features

- **Message notifications:** a bell and unread count in the top bar; open a notification to jump directly to the relevant group or direct conversation.
- **Personal Notes and chats:** separate self-notes, five direct-message threads, and one group chat. Direct-message threads use a shared key so both members see the same local conversation in this browser.
- **Image cropping:** adjustable square crop for profile pictures and a 4:3 crop for post photos, with zoom and horizontal/vertical positioning.
- **Post-only filters:** Standard, Vivid, Monochrome, Warm, and Cool. Profile pictures remain natural and have no filter controls.
- **Snake:** a playable Snake game with keyboard controls, mobile direction buttons, pause/restart, score, and a locally stored best score.
- **Memory Wall:** all 38 supplied photos are in `memory-wall/photos/`.
- **Profiles:** editable name, username, 167-character bio, profile photo, posts/reposts, and approximate local activity time.
- **The Bro Code:** add a `CODE` word and its `Function` description.
- **Group photo:** invisible clickable face areas open the correct member profiles.
- **IST clock:** a three-sub-dial chronograph and digital time/date based on `Asia/Kolkata`.
- **Navigation:** routes use browser history; Back and Forward restore earlier pages.
- **Branding:** the latest supplied transparent logo is used for the entry screen, in-page mark, and tab icon.

## Run locally

1. Extract the ZIP.
2. Open the `S6XY-main` folder.
3. On Windows, double-click `start-preview.bat`.
4. Or run `python -m http.server 8000` from this folder.
5. Open `http://localhost:8000`.
6. Select one of the six members and enter the shared entry code `SEXYSIX1`.

## Important limitations

This is a static, browser-only edition with no backend. Posts, likes, comments, reposts, profile changes, uploaded/cropped photos, message histories, notification records, Personal Notes, Bro Code entries, and the Snake best score are stored locally in that browser. They do not synchronise between different devices or browsers. Message notifications therefore work when switching among the six member profiles in the same browser profile; they are not push notifications to other people's phones or computers.

The online dot is based on a local heartbeat visible to tabs using the same browser profile. The shared entry password is included in client-side JavaScript and is only a casual gate, not secure authentication.
